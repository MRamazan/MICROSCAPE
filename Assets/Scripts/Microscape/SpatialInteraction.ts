import type { DragInteractorEvent, InteractorEvent } from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import { InteractionManager } from "InteractionKit.lspkg/Core/InteractionManager/InteractionManager"
import { InteractorInputType } from "InteractionKit.lspkg/Core/Interactor/Interactor"
import type { AnatomicalInstance } from "./AnatomicalRegistry"
import { anatomyBounds, projectAnatomy } from "./AnatomyGeometry"
import { CardPlacement, chooseCardPlacement, fitPanelOffset, LayoutObstacle, overlapArea, padViewRect, projectPanel, ViewRect } from "./AdaptiveCardLayout"
import { createAnatomyTarget, createTarget, makeBox, SpatialInput } from "./SpatialInput"
import { arcBand, ghostEdges, makeConnector, makeLines, ring } from "./SpatialVisuals"
import { childHost, informationCardHeight, informationCardWidth, inspectionControls, instrumentLabel, makeActionRow,
    makeGripLabel, makeInformationCard, makeLocatorCue } from "./SpatialUI"
import { holoControlPlate, motion, palette } from "./Holographic"
import { createChildSceneObjectWithParentLayer as child } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import { FlexLayout } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import { ManipulationMode, SpecimenWorkspace } from "./SpecimenWorkspace"
import { knowledgeFor } from "./Voice/BiologyKnowledge"
import { VoiceCompanion } from "./Voice/VoiceCompanion"
import { subtitleSafeTop } from "./Voice/VoiceSubtitles"
import { voicePanelSize } from "./Voice/VoicePanel"

const extractionDistanceCm = 2.8
const extractionHoldSeconds = 0.16
const snapDistanceCm = 4
const arcHalfAngle = 0.77
const arcRadius = 17.8
const cellTarget = "cell"
const panelScale = 0.82
const cardSize = new vec3((informationCardWidth + 0.4) * panelScale,
    (informationCardHeight + 0.4) * panelScale, 1.35 * panelScale)
const inspectionSize = new vec3(inspectionControls.width, inspectionControls.height, 0.45)
const coreControlCenter = new vec3(0, -4.9, 18.75)
const coreControlSize = new vec3(39, 7.1, 7.2)
const coreFallbackSize = new vec3(49, 7.1, 7.2)
const coreGripSize = new vec3(7.85, 3.15, 1.6)
const coreGripHomes = [new vec3(-9, 0.3, 12.9), new vec3(9, 0.3, 12.9)]
const communicationGap = 0.028
const scaleAngle = (scale: number) => ((scale - 0.5) / 1.5 * 2 - 1) * arcHalfAngle

interface Grab {
    readonly id: string
    readonly mode: ManipulationMode
    readonly event: InteractorEvent
    readonly startTime: number
    readonly originalScale: number
    readonly worldScale: vec3
    readonly transform: Transform
    readonly instance: AnatomicalInstance | null
    extracted: boolean
    readonly mousePlane: { point: vec3, normal: vec3, previous: vec3 | null } | null
    offset: vec3
    dragged: boolean
    separated: boolean
}

interface CommunicationMount {
    home: vec3
    target: vec3
}

interface LayoutPose {
    position: vec3
    rotation: quat
    scale: number
}

function readLayoutPose(transform: Transform, plannedLocal?: vec3): LayoutPose {
    const parent = plannedLocal && transform.getSceneObject().getParent()?.getTransform()
    const position = plannedLocal && parent ? parent.getWorldTransform().multiplyPoint(plannedLocal) : transform.getWorldPosition()
    return { position, rotation: transform.getWorldRotation(), scale: transform.getWorldScale().x }
}

function layoutChanged(previous: readonly LayoutPose[], next: readonly LayoutPose[]): boolean {
    return previous.length !== next.length || previous.some((pose, index) => {
        const other = next[index]
        return pose.position.distance(other.position) > 0.32 || Math.abs(pose.rotation.dot(other.rotation)) < 0.99994
            || Math.abs(pose.scale - other.scale) > 0.0003
    })
}

function limit(value: number, min: number, max: number): number { return Math.max(min, Math.min(max, value)) }

function faceViewer(position: vec3, viewer: Transform): quat {
    return quat.lookAt(viewer.getWorldPosition().sub(position).normalize(), viewer.up)
}

export function locatorDirection(view: vec3) {
    const behind = view.z >= -0.1
    let x = view.x
    const y = -view.y
    if (behind && Math.abs(x) + Math.abs(y) < 0.5) x = 1
    return { behind, x, y, side: Math.abs(x) >= Math.abs(y)
        ? x < 0 ? "left" : "right" : y < 0 ? "up" : "down" }
}

@component
export class SpatialInteraction extends BaseScriptComponent {
    @input workspace: SpecimenWorkspace
    @input lineMaterial: Material

    private grab: Grab | null = null
    private handles: ReturnType<SpatialInteraction["buildControls"]> | null = null
    private form: ReturnType<SpatialInteraction["buildFeedback"]> | null = null
    private cardId: string | null = null
    private cardRevision = -1
    private cardTime = 0
    private cardReveal = 0
    private cardPinned = false
    private cardDismissed = false
    private cardGoal: vec3 | null = null
    private cardPlacement: CardPlacement | null = null
    private nextCardLayoutAt = 0
    private cardPoses: LayoutPose[] = []
    private cardProjection = ""
    private cardControls = -1
    private cardAlpha = -1
    private cardHasClearance = true
    private automaticCardHidden = false
    private acquiredId: string | null = null
    private acquiredUntil = 0
    private lastFramePlaced = false
    private voicePanel: Transform | null = null
    private voiceController: VoiceCompanion | null = null
    private walkthroughPanel: SceneObject | null = null
    private framingPanel: Transform | null = null
    private galleryReturn: SceneObject | null = null
    private nextCommunicationFitAt = 0
    private communicationPoses: LayoutPose[] = []
    private communicationProjection = ""
    private communicationTour = false
    private readonly communicationMounts = new Map<Transform, CommunicationMount>()
    private layoutCenter: vec3 | null = null
    private layoutScale = 0
    private mountsDirty = true
    private sliderScale = -1
    private nextMagnificationTextAt = 0
    private magnificationTextScale = -1
    private cardTextWrites = 0
    private magnificationTextWrites = 0
    private inspectionBounds: ViewRect | null = null
    private inspectionAnatomyBounds: ViewRect | null = null
    private coreLift = vec3.zero()
    private nextCoreFitAt = 0
    private corePoses: LayoutPose[] = []
    private coreProjection = ""
    private coreHasDetached = false
    private coreBottomLimit = 0.945
    private coreGripGoals = coreGripHomes.slice()
    private ringGlow = 0.76
    private scaleGlow = 0.73
    private hoveredGrip: SceneObject | null = null
    private lastRestore: object | null = null
    private restoredUntil = 0
    private readonly backgroundBindings: Array<() => void> = []
    private readonly interactionBound = new Set<string>()

    get feedback() {
        return {
            cardVisible: this.form?.cardHost.enabled ?? false,
            cardText: this.form?.card.title.text ?? "",
            pinned: this.cardPinned,
            cardPlacement: this.cardPlacement,
            ghostVisible: this.form?.ghost.host.enabled ?? false,
            locatorVisible: this.form?.locatorHost.enabled ?? false,
            locatorText: this.form?.locator.text ?? "",
            acquired: this.form?.acquired.host.enabled ?? false,
        }
    }

    get controlBounds() {
        if (!this.handles) return null
        const camera = this.workspace.camera
        const toViewer = camera.getSceneObject().getTransform().getInvertedWorldTransform()
        const frame = this.handles.frame.getTransform()
        const dock = this.handles.dock.getTransform()
        return {
            core: projectPanel(camera, toViewer, frame.getWorldTransform().multiplyPoint(coreControlCenter),
                frame.getWorldRotation(), this.coreHasDetached ? coreFallbackSize : coreControlSize),
            grips: this.projectCoreGrips(camera, toViewer),
            voice: this.voicePanel && this.communicationBounds(this.voicePanel, camera, toViewer),
            dock: this.handles.dock.enabled ? projectPanel(camera, toViewer, dock.getWorldPosition(),
                dock.getWorldRotation(), inspectionSize) : null,
            specimen: this.workspace.projectAttachedAnatomy(toViewer),
            restoreAvailable: this.handles.cellButtons[5].button.getSceneObject().enabled || this.handles.dock.enabled,
        }
    }

    get textWrites() { return { card: this.cardTextWrites, magnification: this.magnificationTextWrites } }

    get displayedCardText(): string { return this.form?.card.detail.text ?? "" }

    toggleCardPin(): void {
        this.cardPinned = !this.cardPinned
        this.cardTime = getTime()
        if (this.form) this.form.card.buttons[0].content.text = this.cardPinned ? "Unpin" : "Pin"
    }

    dismissCard(): void { this.cardDismissed = true }

    onAwake(): void {
        this.createEvent("OnStartEvent").bind(() => {
            this.workspace.configureHighlightPresentation(this.sceneObject, this.lineMaterial)
            this.handles = this.buildControls()
            this.form = this.buildFeedback()
            const manager = InteractionManager.getInstance()
            for (const interactor of manager.getInteractorsByType(InteractorInputType.All)) {
                let beganOnBackground = false
                this.backgroundBindings.push(
                    interactor.onTriggerStart.add(target => { beganOnBackground = !target && !this.grab }),
                    interactor.onTriggerCanceled.add(() => { beganOnBackground = false }),
                    interactor.onTriggerEnd.add(target => {
                        if (beganOnBackground && !target && !this.grab) {
                            if (this.form?.cardHost.enabled) this.dismissCard()
                            if (this.workspace.interaction.highlightedId && this.workspace.clearHighlight("manual").ok) {
                                console.log("[MICROSCAPE Spatial] Highlight cleared in empty space.")
                            }
                        }
                        beganOnBackground = false
                    }),
                )
            }
            const root = this.workspace.getSceneObject()
            for (let index = 0; index < root.getChildrenCount(); index++) {
                const panel = root.getChild(index)
                if (panel.name === "Voice Feasibility") {
                    this.voicePanel = panel.getTransform()
                    this.voiceController = panel.getComponent(VoiceCompanion.getTypeName()) as VoiceCompanion | null
                }
                if (panel.name === "Specimen Gallery") this.galleryReturn = childHost(panel, "Gallery Return")
            }
            if (this.galleryReturn) {
                const navigation = this.galleryReturn.getTransform()
                const home = new vec3(-25, 28, -10)
                navigation.setLocalPosition(home)
                this.communicationMounts.set(navigation, { home, target: home })
            }
            this.bindActiveAnatomy()
            this.workspace.inspectionKeepouts = () => {
                const controls = this.controlBounds
                if (!controls) return { required: [], unpinnedCard: null }
                const rects = [...controls.grips]
                const camera = this.workspace.camera
                const toViewer = camera.getSceneObject().getTransform().getInvertedWorldTransform()
                const card = this.form?.cardHost.enabled ? this.form.cardHost.getTransform() : null
                const cardBounds = card ? projectPanel(camera, toViewer, card.getWorldPosition(), card.getWorldRotation(), cardSize) : null
                const navigation = this.galleryReturn?.enabled ? this.galleryReturn.getTransform() : null
                const framing = this.handles?.framingControls.getTransform()
                for (const rect of [controls.core, controls.voice, controls.dock,
                    this.cardPinned ? cardBounds : null,
                    navigation && projectPanel(camera, toViewer, navigation.getWorldPosition(), navigation.getWorldRotation(), new vec3(11, 3.2, 0.5)),
                    framing && projectPanel(camera, toViewer, framing.getWorldPosition(), framing.getWorldRotation(),
                        new vec3(this.workspace.workspaceLocked ? 23.2 : 14.8, 3.2, 0.5))]) {
                    if (rect) rects.push(rect)
                }
                return { required: rects, unpinnedCard: this.cardPinned ? null : cardBounds }
            }
            this.backgroundBindings.push(this.workspace.onSpecimenEvicted.add(id => { this.interactionBound.delete(id) }))
            this.backgroundBindings.push(this.workspace.onSpecimenChanged.add(() => {
                this.bindActiveAnatomy()
                this.layoutCenter = null
                this.corePoses = []
                this.nextCoreFitAt = 0
                this.cardGoal = null
                this.cardPlacement = null
                this.cardId = null
                this.cardPinned = false
                this.acquiredId = null
                this.acquiredUntil = 0
            }))
            console.log("[MICROSCAPE Spatial] InteractionKit anatomy and spatial controls ready.")
        })
        this.createEvent("LateUpdateEvent").bind(() => this.update())
        this.createEvent("OnDisableEvent").bind(() => {
            if (this.grab) this.finish(true)
        })
        this.createEvent("OnDestroyEvent").bind(() => {
            this.workspace.inspectionKeepouts = null
            this.backgroundBindings.forEach(remove => remove())
        })
    }

    private bindActiveAnatomy(): void {
        const specimenId = this.workspace.activeDefinition.id
        if (this.interactionBound.has(specimenId)) return
        for (const instance of this.workspace.getAnatomicalInstances()) {
            if (instance.definition.selectable) {
                const id = instance.definition.id
                createAnatomyTarget(instance, this.handlers("anatomy", () => id))
            }
        }
        this.interactionBound.add(specimenId)
    }

    private buildControls() {
        const frame = childHost(this.sceneObject, "Specimen Ring")
        const dock = childHost(this.sceneObject, "Inspection Controls")
        const move = childHost(frame, "Move Cell")
        const rotate = childHost(frame, "Rotate Cell")
        const slider = childHost(frame, "Scale Cell")
        const actions = childHost(frame, "Cell Actions")
        const turnPart = childHost(dock, "Rotate Organelle")
        const scalePart = childHost(dock, "Scale Organelle")
        const partActions = childHost(dock, "Organelle Actions")

        const sections = [-2.94, -1.89, -0.84, 0.21, 1.26, 2.31]
        const ringFrame = makeLines(frame, "Segmented Motion Frame", this.lineMaterial, palette.cyan, [
            ...sections.map(a => ring(15.65, a, a + 0.80)),
            ...sections.map(a => ring(15.0, a + 0.07, a + 0.73, -0.48)),
        ])
        ringFrame.material.mainPass.blendMode = BlendMode.Normal
        ringFrame.material.mainPass.lineWidth = 2.5
        const plate = arcBand(frame, "Motion Ring Front Rail", this.lineMaterial, palette.cyan, 15.46, 0.60, -1.16, 1.16, 0.03)
        const marks = (radius: number, angle: number, length: number, y: number) =>
            [new vec3(Math.sin(angle) * radius, y, Math.cos(angle) * radius),
                new vec3(Math.sin(angle) * (radius + length), y, Math.cos(angle) * (radius + length))]
        makeLines(frame, "Motion Ring Precision Ticks", this.lineMaterial, palette.teal,
            Array.from({ length: 35 }, (_, i) => marks(15.85, -2.88 + i * 0.17, i % 4 === 0 ? 0.84 : 0.28, -0.02)))
            .material.mainPass.lineWidth = 2
        const scaleTrack = arcBand(frame, "Magnification Arc", this.lineMaterial, palette.violet,
            arcRadius, 0.72, -arcHalfAngle, arcHalfAngle, -2.60)
        makeLines(frame, "Magnification Graduations", this.lineMaterial, palette.violet,
            Array.from({ length: 13 }, (_, i) => marks(arcRadius + 0.25, -arcHalfAngle + i * arcHalfAngle / 6,
                i % 4 === 0 ? 0.86 : i % 2 === 0 ? 0.63 : 0.34, -2.59))).material.mainPass.lineWidth = 2
        makeLines(frame, "Native Magnification Reference", this.lineMaterial, palette.amber,
            [marks(arcRadius - 0.80, scaleAngle(1), 2.08, -2.57)]).material.mainPass.lineWidth = 3
        for (const [name, text, theta] of [["Minimum Magnification", "0.5×", -arcHalfAngle],
            ["Maximum Magnification", "2.0×", arcHalfAngle]] as const) {
            const mark = child(name, frame)
            mark.getTransform().setLocalPosition(new vec3(Math.sign(theta) * 16.8, -4.85, Math.cos(theta) * 19.6))
            holoControlPlate(mark, this.lineMaterial, 5.0, 2.55, palette.violet)
            instrumentLabel(mark, text, 54, 4.55, 2.55, false, "number")
        }
        move.getTransform().setLocalPosition(coreGripHomes[0])
        rotate.getTransform().setLocalPosition(coreGripHomes[1])
        actions.getTransform().setLocalPosition(new vec3(0, -6, 18.5))
        turnPart.getTransform().setLocalPosition(new vec3(-inspectionControls.columnOffset, inspectionControls.rowOffset, 0))
        scalePart.getTransform().setLocalPosition(new vec3(inspectionControls.columnOffset, inspectionControls.rowOffset, 0))
        partActions.getTransform().setLocalPosition(new vec3(0, -inspectionControls.rowOffset, 0))
        const grips = [
            { host: move, appearance: makeGripLabel(move, this.lineMaterial, "Move", 7.6, palette.cyan, "translate"), glow: 0.8 },
            { host: rotate, appearance: makeGripLabel(rotate, this.lineMaterial, "Rotate", 7.6, palette.cyan, "rotate"), glow: 0.8 },
            { host: slider, appearance: makeGripLabel(slider, this.lineMaterial, "1.00×", 6.7, palette.violet, "scale"), glow: 0.8 },
            { host: turnPart, appearance: makeGripLabel(turnPart, this.lineMaterial, "Rotate", inspectionControls.buttonWidth,
                palette.teal, "rotate", true), glow: 0.8 },
            { host: scalePart, appearance: makeGripLabel(scalePart, this.lineMaterial, "Resize", inspectionControls.buttonWidth,
                palette.teal, "scale", true), glow: 0.8 },
        ]
        const attach = (host: SceneObject, width: number, mode: ManipulationMode, target: () => string | null, height = 2.8) => {
            const input = createTarget(host, [makeBox(new vec3(width, height, 1.5))], this.handlers(mode, target))
            input.onHoverEnter.add(() => { this.hoveredGrip = host })
            input.onHoverExit.add(() => { if (this.hoveredGrip === host) this.hoveredGrip = null })
        }
        attach(move, 7.6, "move", () => cellTarget)
        attach(rotate, 7.6, "rotate", () => cellTarget)
        attach(slider, 6.7, "scale", () => cellTarget)
        attach(turnPart, inspectionControls.buttonWidth, "rotate", () => this.selectedExtracted(), inspectionControls.rowHeight)
        attach(scalePart, inspectionControls.buttonWidth, "scale", () => this.selectedExtracted(), inspectionControls.rowHeight)
        const cellButtons = makeActionRow(actions, this.lineMaterial, [
            { title: "Reset pose", width: 9.2, run: () => this.workspace.resetPose() },
            { title: "Reset scale", width: 9.35, accent: palette.violet, run: () => { if (!this.grab) this.setCellScale(1) } },
            { title: "Deselect", width: 7.3, run: () => { if (!this.grab) this.workspace.clearHighlight() } },
            { title: "Next part", width: 7.8, run: () => this.nextExtracted() },
            { title: "Locate", width: 5.7, run: () => { if (!this.workspace.stopInspection()) this.locateSelected() } },
            { title: "Restore", width: 6, run: () => this.restoreSelected() },
        ])
        const partButtons = makeActionRow(partActions, this.lineMaterial, [
            { title: "Locate", width: inspectionControls.buttonWidth, accent: palette.amber, run: () => this.locateOrStop() },
            { title: "Restore", width: inspectionControls.buttonWidth, accent: palette.teal, run: () => this.restoreSelected() },
        ], true)
        const framingControls = child("Workspace Framing Controls", this.sceneObject)
        const framingButtons = makeActionRow(framingControls, this.lineMaterial, [
            { title: "Lock Workspace", width: 14.8, run: () => this.workspace.setWorkspaceLocked(!this.workspace.workspaceLocked) },
            { title: "Recenter", width: 8.0, accent: palette.teal, run: () => this.workspace.recenterWorkspace() },
        ])
        dock.getTransform().setWorldScale(vec3.one())
        dock.enabled = false
        return { frame, dock, slider, scaleLabel: grips[2].appearance.label, cellButtons, partButtons, actions, grips, ringFrame, plate, scaleTrack,
            framingControls, framingButtons }
    }

    private buildFeedback() {
        const cardHost = childHost(this.sceneObject, "Anatomy Information")
        const locatorHost = childHost(this.sceneObject, "Anatomy Locator")
        const ghost = makeLines(childHost(this.sceneObject, "Restoration Guide"), "Native Pose Outline",
            this.lineMaterial, palette.teal, ghostEdges())
        ghost.material.mainPass.blendMode = BlendMode.Normal
        ghost.material.mainPass.depthWrite = false
        const acquired = makeLines(childHost(this.sceneObject, "Locator Acquisition"), "Acquisition Halo",
            this.lineMaterial, palette.teal, [0, 1, 2, 3].map(i => ring(1, i * Math.PI / 2 + 0.16, (i + 1) * Math.PI / 2 - 0.16)))
        acquired.material.mainPass.blendMode = BlendMode.Normal
        const inspection = makeLines(this.sceneObject, "Extracted Inspection Ring", this.lineMaterial, palette.violet,
            [0, 1, 2, 3].map(i => ring(1, i * Math.PI / 2 + 0.20, (i + 1) * Math.PI / 2 - 0.30)))
        inspection.material.mainPass.blendMode = BlendMode.Normal
        const restorePulse = makeLines(this.sceneObject, "Native Pose Confirmation", this.lineMaterial, palette.teal,
            [0, 1, 2, 3].map(i => ring(1, i * Math.PI / 2 + 0.15, (i + 1) * Math.PI / 2 - 0.15)))
        restorePulse.material.mainPass.blendMode = BlendMode.Normal
        const connector = makeConnector(this.sceneObject, this.lineMaterial)
        const card = makeInformationCard(cardHost, this.lineMaterial, () => this.toggleCardPin(), () => this.dismissCard())
        const locator = makeLocatorCue(locatorHost, this.lineMaterial, () => {
            if (this.workspace.locatorTargetId) console.log("[MICROSCAPE Spatial] Locator canceled.")
            this.workspace.locate(null)
        })
        cardHost.enabled = false
        locatorHost.enabled = false
        ghost.host.enabled = false
        acquired.host.enabled = false
        inspection.host.enabled = false
        restorePulse.host.enabled = false
        return { cardHost, card, connector, locatorHost, locator, ghost, acquired, inspection, restorePulse }
    }

    private selectedExtracted(): string | null {
        const id = this.workspace.interaction.selectedId
        return id && this.workspace.isExtracted(id) ? id : null
    }

    private locateOrStop(): void {
        const id = this.selectedExtracted()
        if (id && this.workspace.stopInspection(id)) return
        this.locateSelected()
    }

    private locateSelected(): void {
        const id = this.selectedExtracted()
        if (id && this.workspace.locate(id)) console.log("[MICROSCAPE Spatial] Locate requested for " + id)
    }

    private restoreSelected(): void {
        const id = this.selectedExtracted()
        if (id && this.workspace.restore(id)) console.log("[MICROSCAPE Spatial] Restore requested for " + id)
    }

    private nextExtracted(): void {
        if (this.grab) return
        const { extractedIds, selectedId } = this.workspace.interaction
        if (!extractedIds.length) return
        const currentlySelected = selectedId ? extractedIds.indexOf(selectedId) : -1
        this.workspace.select(extractedIds[(currentlySelected + 1) % extractedIds.length])
    }

    private handlers(mode: ManipulationMode, target: () => string | null): SpatialInput {
        return {
            start: event => {
                const id = target()
                if (id) this.begin(id, mode, event)
            },
            drag: event => this.drag(event),
            finish: (event, canceled) => {
                if (this.sameGrab(event)) this.finish(canceled || (!this.grab?.dragged && event.endedInsideInteractable === false))
            },
            hover: inside => {
                if (mode !== "anatomy" || this.grab) return
                const id = target()
                if (inside || this.workspace.interaction.hoveredId === id) this.workspace.setHovered(inside ? id : null)
            },
        }
    }

    private sameGrab(event: InteractorEvent): boolean {
        return !!this.grab && this.grab.event.interactor === event.interactor
            && this.grab.event.interactable === event.interactable
    }

    private transformFor(id: string): Transform | null {
        return id === cellTarget ? this.workspace.activeSpecimen.getTransform()
            : this.workspace.resolveInstance(id)?.object.getTransform() ?? null
    }

    private begin(id: string, mode: ManipulationMode, event: InteractorEvent): void {
        const transform = this.transformFor(id)
        if (this.grab || !transform || !this.workspace.beginManipulation(id, mode)) return
        let mousePlane: Grab["mousePlane"] = null
        if (mode === "anatomy" && event.interactor.inputType === InteractorInputType.Mouse) {
            // The Preview mouse ray ends at the raycast limit. Measure motion at the anatomy instead.
            const point = event.interactor.targetHitPosition ?? transform.getWorldPosition()
            const normal = this.workspace.camera.getSceneObject().getTransform().forward
            mousePlane = { point, normal, previous: this.mousePointOnPlane(event, point, normal) }
        }
        const extracted = this.workspace.isExtracted(id)
        this.grab = {
            id, mode, event, startTime: getTime(), originalScale: this.cellScale,
            worldScale: transform.getWorldScale(), transform, instance: this.workspace.resolveInstance(id),
            mousePlane, offset: vec3.zero(), dragged: false, extracted, separated: extracted,
        }
    }

    private mousePointOnPlane(event: InteractorEvent, point: vec3, normal: vec3): vec3 | null {
        const { startPoint, direction } = event.interactor
        if (!startPoint || !direction) return null
        const alignment = direction.dot(normal)
        if (Math.abs(alignment) < 0.01) return null
        const travel = point.sub(startPoint).dot(normal) / alignment
        return Number.isFinite(travel) && travel > 0 ? startPoint.add(direction.uniformScale(travel)) : null
    }

    private drag(event: DragInteractorEvent): void {
        const grab = this.grab
        if (!grab || !this.sameGrab(event)) return
        const transform = grab.transform
        let delta = event.dragVector
        if (grab.mousePlane) {
            const plane = grab.mousePlane
            const point = this.mousePointOnPlane(event, plane.point, plane.normal)
            const previous = plane.previous
            plane.previous = point
            if (!point || !previous) return
            delta = point.sub(previous)
        }
        if (!Number.isFinite(delta.x + delta.y + delta.z)) return
        grab.offset = grab.offset.add(delta)
        if (grab.mode === "anatomy") {
            if (!grab.extracted) {
                if (getTime() - grab.startTime < extractionHoldSeconds || grab.offset.length < extractionDistanceCm
                    || !this.workspace.extract(grab.id)) return
                grab.extracted = true
                this.workspace.select(grab.id)
                transform.setWorldPosition(transform.getWorldPosition().add(grab.offset))
                console.log("[MICROSCAPE Spatial] Extracted " + grab.id)
            } else {
                transform.setWorldPosition(transform.getWorldPosition().add(delta))
            }
            grab.dragged = grab.dragged || grab.offset.length > 0.08
            if (!grab.separated && grab.instance && this.returnDistance(grab.instance) > snapDistanceCm + 1) {
                grab.separated = true
            }
            return
        }
        const camera = this.workspace.camera.getSceneObject().getTransform().getWorldRotation()
        const x = delta.dot(camera.multiplyVec3(new vec3(1, 0, 0)))
        const y = delta.dot(camera.multiplyVec3(new vec3(0, 1, 0)))
        grab.dragged = grab.dragged || delta.length > 0.01
        if (grab.mode === "move") transform.setWorldPosition(transform.getWorldPosition().add(delta))
        if (grab.mode === "rotate") {
            const change = quat.fromEulerAngles(-y * 0.043, x * 0.058, 0)
            transform.setWorldRotation(change.multiply(transform.getWorldRotation()))
        }
        if (grab.mode === "scale") {
            const travel = grab.offset.dot(camera.multiplyVec3(new vec3(1, 0, 0)))
            if (grab.id === cellTarget) this.setCellScale(grab.originalScale + travel * 1.5 / 25)
            else transform.setWorldScale(grab.worldScale.uniformScale(limit(1 + travel / 13, 0.55, 2)))
        }
    }

    private finish(canceled: boolean): void {
        const grab = this.grab
        if (!grab) return
        this.grab = null
        this.workspace.endManipulation(grab.id, !canceled && grab.dragged)
        if (grab.mode === "anatomy" && !canceled) {
            if (!grab.dragged && grab.offset.length < extractionDistanceCm) this.workspace.select(grab.id)
            if (grab.dragged && this.workspace.isExtracted(grab.id)) {
                const instance = this.workspace.resolveInstance(grab.id)
                if (instance && grab.separated && this.returnDistance(instance) <= snapDistanceCm) {
                    if (this.workspace.restore(grab.id)) console.log("[MICROSCAPE Spatial] Magnetic restore requested for " + grab.id)
                } else this.workspace.select(grab.id)
            }
        }
        console.log("[MICROSCAPE Spatial] " + JSON.stringify({
            event: canceled ? "grab_cancelled" : "grab_released", id: grab.id, mode: grab.mode,
            input: InteractorInputType[grab.event.interactor.inputType] ?? "unknown",
            dragged: grab.dragged, scale: Math.round(this.cellScale * 100) / 100,
            extractedIds: this.workspace.interaction.extractedIds,
            ...(grab.mousePlane ? { dragDepth: "anatomy", offsetCm: Math.round(grab.offset.length * 100) / 100 } : {}),
        }))
    }

    private returnDistance(instance: AnatomicalInstance): number {
        return instance.object.getTransform().getWorldPosition().distance(this.workspace.nativeWorldPose(instance).position)
    }

    private get cellScale(): number {
        return this.workspace.activeSpecimen.getTransform().getLocalScale().x / this.workspace.baseScale
    }

    private setCellScale(value: number): void {
        this.workspace.activeSpecimen.getTransform().setLocalScale(vec3.one().uniformScale(limit(value, 0.5, 2) * this.workspace.baseScale))
    }

    private update(): void {
        if (!this.handles || !this.form) return
        const { handles } = this
        const head = this.workspace.camera.getSceneObject().getTransform()
        if (!this.lastFramePlaced) {
            if (!this.workspace.ready) return
            this.lastFramePlaced = true
        }
        const scale = this.cellScale
        const cellLocal = this.workspace.activeSpecimen.getTransform().getLocalPosition()
        const state = this.workspace.spatialState
        const selected = state.selectedId ? this.workspace.resolveInstance(state.selectedId) : null
        const extracted = selected && this.workspace.isExtracted(selected.definition.id) ? selected : null
        this.placeInspectionControls(handles.dock, extracted, head)
        this.placeWorkspaceControls(handles, cellLocal, scale, state.extractedIds.length > 0)
        if (Math.abs(scale - this.sliderScale) > 0.0001) {
            this.sliderScale = scale
            const angle = scaleAngle(scale)
            handles.slider.getTransform().setLocalPosition(new vec3(Math.sin(angle) * arcRadius, -2.6, Math.cos(angle) * arcRadius))
        }
        const now = getTime()
        if (scale !== this.magnificationTextScale && (now >= this.nextMagnificationTextAt || !this.grab)) {
            this.magnificationTextScale = scale
            const reading = scale.toFixed(2) + "×"
            if (handles.scaleLabel.text !== reading) {
                handles.scaleLabel.text = reading
                this.magnificationTextWrites++
                this.nextMagnificationTextAt = now + 0.10
            }
        }

        const rotatingId = this.workspace.rotatingInspectionId
        const selectedRotating = !!extracted && rotatingId === extracted.definition.id
        const coreLabel = rotatingId ? "Stop" : "Locate"
        const partLabel = selectedRotating ? "Stop" : "Locate"
        if (handles.cellButtons[4].content.text !== coreLabel) handles.cellButtons[4].content.text = coreLabel
        if (handles.partButtons[0].content.text !== partLabel) handles.partButtons[0].content.text = partLabel
        this.keepCommunicationControlsInReach(state.extractedIds)
        const visibility = [true, true, !!selected, state.extractedIds.length > 1 || (!!state.extractedIds.length && !extracted),
            (!!extracted && !handles.dock.enabled) || (!!rotatingId && !selectedRotating), !!extracted && !handles.dock.enabled]
        let needsLayout = false
        handles.cellButtons.forEach(({ button }, index) => {
            const object = button.getSceneObject()
            if (object.enabled !== visibility[index]) {
                object.enabled = visibility[index]
                needsLayout = true
            }
            if (button.inactive !== !!this.grab) button.inactive = !!this.grab
        })
        if (needsLayout) (handles.actions.getComponent(FlexLayout.getTypeName()) as FlexLayout).refreshChildren()
        const [lockAction, recenterAction] = handles.framingButtons
        const locked = this.workspace.workspaceLocked
        const lockLabel = locked ? "Unlock Workspace" : "Lock Workspace"
        if (lockAction.content.text !== lockLabel) {
            lockAction.content.text = lockLabel
            lockAction.plate.setAccent(locked ? palette.teal : palette.cyan)
        }
        if (lockAction.button.inactive !== !!this.grab) lockAction.button.inactive = !!this.grab
        if (recenterAction.button.inactive !== !!this.grab) recenterAction.button.inactive = !!this.grab
        const recenterHost = recenterAction.button.getSceneObject()
        if (recenterHost.enabled !== locked) {
            recenterHost.enabled = locked
            this.communicationPoses = []
            this.nextCommunicationFitAt = 0
            const layout = handles.framingControls.getComponent(FlexLayout.getTypeName()) as FlexLayout
            layout.refreshChildren()
        }
        this.updateControlLight()
        this.updateInspection(extracted)
        this.updateCard(selected, state)
        this.updateGhost(extracted ?? this.grab?.instance ?? null)
        this.updateLocator(head)
        this.updateRestorationFeedback(state.recentInteractions)
    }

    private updateControlLight(): void {
        if (!this.handles) return
        const { grips, ringFrame, plate, scaleTrack, slider } = this.handles
        const active = this.grab?.event.interactable.sceneObject
        const step = Math.min(1, getDeltaTime() / motion.focus)
        const ringTarget = active || this.hoveredGrip ? 1 : 0.86
        const scaleTarget = active === slider || this.hoveredGrip === slider ? 1 : 0.88
        if (Math.abs(ringTarget - this.ringGlow) > 0.002) {
            this.ringGlow += (ringTarget - this.ringGlow) * step
            plate.material.mainPass.baseColor = new vec4(palette.cyan.x, palette.cyan.y, palette.cyan.z, this.ringGlow)
            ringFrame.material.mainPass.baseColor = new vec4(palette.cyan.x, palette.cyan.y, palette.cyan.z, this.ringGlow * 0.9)
        }
        if (Math.abs(scaleTarget - this.scaleGlow) > 0.002) {
            this.scaleGlow += (scaleTarget - this.scaleGlow) * step
            scaleTrack.material.mainPass.baseColor = new vec4(palette.violet.x, palette.violet.y, palette.violet.z, this.scaleGlow)
        }
        for (const grip of grips) {
            const intensity = active === grip.host || this.hoveredGrip === grip.host ? 1 : active ? 0.37 : 0.92
            if (Math.abs(intensity - grip.glow) <= 0.002) continue
            grip.glow += (intensity - grip.glow) * step
            grip.appearance.surface.setOpacity(grip.glow)
        }
    }

    private updateInspection(instance: AnatomicalInstance | null): void {
        if (!this.form) return
        const ring = this.form.inspection
        ring.host.enabled = !!instance
        if (!instance) return
        const target = instance.object.getTransform()
        const bounds = anatomyBounds(instance)
        const size = bounds.size.mult(target.getWorldScale())
        const center = target.getWorldTransform().multiplyPoint(bounds.center)
        ring.host.getTransform().setWorldPosition(center.add(new vec3(0, -Math.max(1.8, Math.min(5.5, size.length * 0.29)), 0)))
        ring.host.getTransform().setWorldScale(vec3.one().uniformScale(Math.max(2.5, size.length * 0.53)))
        const opacity = this.grab?.id === instance.definition.id ? 0.84 : 0.60
        ring.material.mainPass.baseColor = new vec4(palette.violet.x, palette.violet.y, palette.violet.z, opacity)
    }

    private placeInspectionControls(dock: SceneObject, instance: AnatomicalInstance | null, viewer: Transform): void {
        this.inspectionBounds = null
        this.inspectionAnatomyBounds = null
        if (!instance) {
            dock.enabled = false
            return
        }
        const camera = this.workspace.camera
        const transform = dock.getTransform()
        const toViewer = viewer.getInvertedWorldTransform()
        const { bounds, viewer: partPosition, intersectsFrame } = projectAnatomy(camera, toViewer, instance)
        if (!bounds || !intersectsFrame || partPosition.z > -10) {
            dock.enabled = false
            return
        }
        this.inspectionAnatomyBounds = bounds
        const centerX = (bounds.left + bounds.right) * 0.5
        const top = bounds.bottom + 0.016
        const depth = -partPosition.z - 2
        let aim = new vec2(centerX, top)
        let position = camera.screenSpaceToWorldSpace(aim, depth)
        let facing = faceViewer(position, viewer)
        let rect = projectPanel(camera, toViewer, position, facing, inspectionSize)
        for (let pass = 0; pass < 2 && rect; pass++) {
            aim = aim.add(new vec2(centerX - (rect.left + rect.right) * 0.5, top - rect.top))
            position = camera.screenSpaceToWorldSpace(aim, depth)
            facing = faceViewer(position, viewer)
            rect = projectPanel(camera, toViewer, position, facing, inspectionSize)
        }
        dock.enabled = !!rect && rect.left < 1 && rect.right > 0 && rect.top < 1 && rect.bottom > 0
        if (!dock.enabled) return
        this.inspectionBounds = rect
        if (transform.getWorldPosition().distance(position) > 0.008) transform.setWorldPosition(position)
        if (Math.abs(facing.dot(transform.getWorldRotation())) < 0.999999) transform.setWorldRotation(facing)
    }

    private projectCoreGrips(camera: Camera, toViewer: mat4, planned = false): ViewRect[] {
        const rects: ViewRect[] = []
        for (let i = 0; i < this.coreGripGoals.length; i++) {
            const transform = this.handles!.grips[i].host.getTransform()
            const pose = readLayoutPose(transform, planned ? this.coreGripGoals[i] : undefined)
            const rect = projectPanel(camera, toViewer, pose.position, pose.rotation, coreGripSize)
            if (rect) rects.push(rect)
        }
        return rects
    }

    private fitCoreControls(stage: Transform, home: vec3, hasDetached: boolean): void {
        const now = getTime()
        const handles = this.handles!
        const bottomLimit = this.voiceController?.subtitles?.visible ? subtitleSafeTop - 0.016 : 0.945
        const subtitleChanged = bottomLimit !== this.coreBottomLimit
        if (!this.grab && !this.workspace.framingInMotion && (subtitleChanged || now >= this.nextCoreFitAt)) {
            this.nextCoreFitAt = now + 0.20
            const camera = this.workspace.camera
            const viewer = camera.getSceneObject().getTransform()
            const poses = [readLayoutPose(viewer), readLayoutPose(this.workspace.activeSpecimen.getTransform())]
            const inspection = this.inspectionBounds
            const inspectionKeepouts = [this.inspectionAnatomyBounds, inspection].filter((box): box is ViewRect => !!box)
            const gripBottom = Math.min(0.925, bottomLimit)
            if (gripBottom < 0.925) inspectionKeepouts.push({ left: 0, right: 1, top: gripBottom, bottom: 1 })
            if (inspection) poses.push(readLayoutPose(handles.dock.getTransform()))
            const projection = this.projectionKey(camera)
            if (subtitleChanged || projection !== this.coreProjection || hasDetached !== this.coreHasDetached || layoutChanged(this.corePoses, poses)) {
                this.coreProjection = projection
                this.corePoses = poses
                this.coreHasDetached = hasDetached
                this.coreBottomLimit = bottomLimit
                const toViewer = viewer.getInvertedWorldTransform()
                const parent = this.sceneObject.getTransform()
                const frame = parent.getWorldTransform()
                const rotation = stage.getWorldRotation()
                const size = hasDetached ? coreFallbackSize : coreControlSize
                const center = frame.multiplyPoint(home.add(coreControlCenter))
                const rect = projectPanel(camera, toViewer, center, rotation, size)
                const anatomy = this.workspace.projectAttachedAnatomy(toViewer)
                const offsetAt = (point: vec3, delta: vec2): vec3 => {
                    const depth = -toViewer.multiplyPoint(point).z
                    const projected = camera.worldSpaceToScreenSpace(point)
                    return camera.screenSpaceToWorldSpace(projected.add(delta), depth)
                        .sub(camera.screenSpaceToWorldSpace(projected, depth))
                }
                if (rect) {
                    const bottom = bottomLimit - rect.bottom
                    const elongated = this.workspace.activeDefinition.frameWholeAnatomy
                    const stageGap = elongated ? 0.078 : 0.014
                    const allowedRise = elongated ? 0.17 : 0.06
                    const edge = anatomy && anatomy.bottom > 0.2 && anatomy.top < 0.86
                        ? Math.max(-allowedRise, anatomy.bottom + stageGap - rect.top) : 0
                    const dy = Math.min(edge, bottom)
                    this.coreLift = parent.getInvertedWorldTransform().multiplyDirection(offsetAt(center, new vec2(0, dy)))
                    const stageOrigin = frame.multiplyPoint(home.add(this.coreLift))
                    const translated = projectPanel(camera, toViewer, stageOrigin.add(rotation.multiplyVec3(coreControlCenter)), rotation, size)
                    this.coreGripGoals = coreGripHomes.map((anchor, index) => {
                        const point = stageOrigin.add(rotation.multiplyVec3(anchor))
                        const bounds = projectPanel(camera, toViewer, point, rotation, coreGripSize)
                        if (!bounds) return anchor
                        const gap = 0.014
                        let dx = 0
                        if (anatomy && overlapArea(bounds, padViewRect(anatomy, gap)) > 0) {
                            dx = index === 0 ? anatomy.left - gap - bounds.right : anatomy.right + gap - bounds.left
                        }
                        dx = limit(dx, 0.045 - bounds.left, 0.955 - bounds.right)
                        const spansArc = translated && bounds.left + dx < translated.right && bounds.right + dx > translated.left
                        const rise = spansArc ? Math.min(0, translated.top - gap - bounds.bottom) : 0
                        const dy = limit(rise, 0.075 - bounds.top, gripBottom - bounds.bottom)
                        let screenOffset = new vec2(dx, dy)
                        if (inspectionKeepouts.length > 0) {
                            const shifted = { left: bounds.left + dx, right: bounds.right + dx,
                                top: bounds.top + dy, bottom: bounds.bottom + dy }
                            if (inspectionKeepouts.some(box => overlapArea(shifted, padViewRect(box, gap)) > 0)) {
                                screenOffset = screenOffset.add(fitPanelOffset(shifted, anatomy,
                                    translated ? [...inspectionKeepouts, translated] : inspectionKeepouts, gap))
                            }
                        }
                        const offset = offsetAt(point, new vec2(screenOffset.x, Math.min(screenOffset.y, gripBottom - bounds.bottom)))
                        return anchor.add(rotation.invert().multiplyVec3(offset))
                    })
                }
            }
        }
        const goal = home.add(this.coreLift)
        const current = stage.getLocalPosition()
        if (current.distance(goal) > 0.02) stage.setLocalPosition(goal)
        if (this.grab || this.workspace.framingInMotion) return
        const blend = 1 - Math.exp(-getDeltaTime() / 0.12)
        for (let index = 0; index < this.coreGripGoals.length; index++) {
            const pose = handles.grips[index].host.getTransform()
            const currentGrip = pose.getLocalPosition()
            const target = this.coreGripGoals[index]
            if (currentGrip.distance(target) > 0.015) pose.setLocalPosition(vec3.lerp(currentGrip, target, blend))
        }
    }
    private placeWorkspaceControls(
        handles: ReturnType<SpatialInteraction["buildControls"]>,
        center: vec3,
        scale: number,
        hasDetached: boolean,
    ): void {
        const changed = !this.layoutCenter || this.layoutCenter.distance(center) >= 0.01 || Math.abs(this.layoutScale - scale) >= 0.0001
        // Positions are in the workspace frame. Only moving or resizing the cell moves its controls.
        const compact = limit((scale - 1.10) / 0.55, 0, 1)
        const stage = handles.frame.getTransform()
        this.fitCoreControls(stage, center.add(new vec3(0, -8.2 * scale - 2.2 + 2.5 * compact, 0)), hasDetached)
        if (!changed && (!this.mountsDirty || this.grab)) return
        this.layoutCenter = center
        this.layoutScale = scale
        const side = 21.6 - 8.3 * compact
        const place = (panel: Transform | null, x: number, y: number, depth: number, size: number): void => {
            if (!panel) return
            const home = center.add(new vec3(x, y, depth))
            const mount = this.communicationMounts.get(panel)
            if (mount) {
                mount.home = home
                return
            }
            panel.setLocalPosition(home)
            panel.setLocalRotation(quat.fromEulerAngles(0, 0, 0))
            panel.setLocalScale(vec3.one().uniformScale(size))
            this.communicationMounts.set(panel, { home, target: home })
        }

        if (this.grab) {
            // The ring tracks the specimen. Panels keep their last planned pose during a grab.
            this.mountsDirty = true
            return
        }
        this.mountsDirty = false
        this.framingPanel ??= handles.framingControls.getTransform()
        place(this.framingPanel, -21.2, 18 + 2 * compact, -10, 0.92)
        place(this.voicePanel, side - 1.2, 17.5 + 3 * compact, -9, panelScale)
        this.nextCommunicationFitAt = 0
        this.communicationPoses = []
    }

    private keepCommunicationControlsInReach(extractedIds: readonly string[]): void {
        if (this.grab || this.workspace.framingInMotion) return
        const now = getTime()
        const tour = this.walkthroughPanelVisible() || this.workspace.walkthroughCueActive
        if (now >= this.nextCommunicationFitAt || tour !== this.communicationTour) {
            this.nextCommunicationFitAt = now + 0.22
            const camera = this.workspace.camera
            const cameraPose = camera.getSceneObject().getTransform()
            const cellPose = this.workspace.activeSpecimen.getTransform()
            const poses = [readLayoutPose(cameraPose), readLayoutPose(cellPose), readLayoutPose(this.handles!.frame.getTransform())]
            this.coreGripGoals.forEach((goal, i) => poses.push(readLayoutPose(this.handles!.grips[i].host.getTransform(), goal)))
            if (this.inspectionBounds) poses.push(readLayoutPose(this.handles!.dock.getTransform()))
            if (this.cardPinned && this.form?.cardHost.enabled) poses.push(readLayoutPose(this.form.cardHost.getTransform()))
            for (const id of extractedIds) {
                const part = this.workspace.resolveInstance(id)
                if (part) poses.push(readLayoutPose(part.object.getTransform()))
            }
            const projection = this.projectionKey(camera)
            if (projection !== this.communicationProjection || layoutChanged(this.communicationPoses, poses)) {
                this.communicationProjection = projection
                this.communicationPoses = poses
                this.communicationTour = tour
                this.fitCommunicationMounts(camera, cameraPose, extractedIds)
            }
        }
        const blend = 1 - Math.exp(-getDeltaTime() / 0.17)
        for (const [panel, mount] of this.communicationMounts) {
            const current = panel.getLocalPosition()
            if (current.distance(mount.target) > 0.035) panel.setLocalPosition(vec3.lerp(current, mount.target, blend))
        }
    }

    private fitCommunicationMounts(camera: Camera, cameraPose: Transform, extractedIds: readonly string[]): void {
        const toViewer = cameraPose.getInvertedWorldTransform()
        const anatomy = this.workspace.projectAttachedAnatomy(toViewer)
        if (!anatomy || anatomy.left >= 1 || anatomy.right <= 0 || anatomy.top >= 1 || anatomy.bottom <= 0) return
        const occupied = this.projectCoreGrips(camera, toViewer, true)
        const narrow = camera.aspect < 1.13
        const stage = this.handles!.frame.getTransform()
        const core = projectPanel(camera, toViewer, stage.getWorldTransform().multiplyPoint(coreControlCenter),
            stage.getWorldRotation(), this.coreHasDetached ? coreFallbackSize : coreControlSize)
        if (core) occupied.push(core)
        if (this.inspectionBounds) occupied.push(this.inspectionBounds)
        for (const id of extractedIds) {
            const part = this.workspace.resolveInstance(id)
            const bounds = part ? projectAnatomy(camera, toViewer, part).bounds : null
            if (bounds) occupied.push(bounds)
        }
        for (const [panel, mount] of this.communicationMounts) {
            if (!panel.getSceneObject().enabled) continue
            const parent = panel.getSceneObject().getParent()?.getTransform()
            if (!parent) continue
            const boundsAt = (local: vec3) => this.communicationBounds(panel, camera, toViewer, local)
            const viewportOffset = (local: vec3, offset: vec2): vec3 => {
                const point = parent.getWorldTransform().multiplyPoint(local)
                const depth = -toViewer.multiplyPoint(point).z
                if (depth <= 0.5) return local
                const projected = camera.worldSpaceToScreenSpace(point)
                const displacement = camera.screenSpaceToWorldSpace(projected.add(offset), depth)
                    .sub(camera.screenSpaceToWorldSpace(projected, depth))
                return parent.getInvertedWorldTransform().multiplyPoint(point.add(displacement))
            }
            let preferred = mount.home
            if (narrow && panel === this.voicePanel) {
                const original = boundsAt(preferred)
                if (original) preferred = viewportOffset(preferred, new vec2(0.961 - original.right, 0))
            }
            const home = boundsAt(preferred)
            const current = boundsAt(mount.target)
            if (!home || !current) continue
            // Reserve navigation first. A moving organelle or dock cannot chase it away.
            const navigation = !!this.galleryReturn && panel.getSceneObject().isSame(this.galleryReturn)
            const obstacles = navigation ? [] : occupied
            const offsetGoal = fitPanelOffset(home, navigation ? null : anatomy, obstacles, communicationGap)
            const collision = !navigation && ((anatomy && overlapArea(current, padViewRect(anatomy, communicationGap * 0.65)) > 0.0001)
                || obstacles.some(rect => overlapArea(padViewRect(rect, communicationGap * 0.65), current) > 0.0001))
            if (Math.abs(offsetGoal.x - (current.left - home.left)) > 0.018
                || Math.abs(offsetGoal.y - (current.top - home.top)) > 0.018 || collision) {
                mount.target = viewportOffset(preferred, offsetGoal)
            }
            const planned = boundsAt(mount.target)
            if (planned) occupied.push(planned)
            const actual = boundsAt(panel.getLocalPosition())
            if (actual && panel.getLocalPosition().distance(mount.target) > 0.3) occupied.push(actual)
        }
    }

    private communicationBounds(panel: Transform, camera: Camera, toViewer: mat4, local = panel.getLocalPosition()): ViewRect | null {
        const parent = panel.getSceneObject().getParent()?.getTransform()
        if (!parent || !panel.getSceneObject().enabled) return null
        const voice = panel === this.voicePanel
        const guided = voice && (this.walkthroughPanelVisible() || this.workspace.walkthroughCueActive)
        const framing = panel === this.framingPanel
        const width = voice ? guided ? 25 : voicePanelSize.width
            : framing ? this.workspace.workspaceLocked ? 23.4 : 15.0 : 12.4
        const height = voice ? guided ? 16.8 : voicePanelSize.height : 3.45
        const scale = panel.getWorldScale()
        const rotation = panel.getWorldRotation()
        const center = parent.getWorldTransform().multiplyPoint(local)
            .add(guided ? rotation.multiplyVec3(new vec3(0, -4 * scale.y, 0)) : vec3.zero())
        return projectPanel(camera, toViewer, center, rotation,
            new vec3((width + 0.3) * scale.x, (height + 0.26) * scale.y, 1.8 * scale.z))
    }

    private projectionKey(camera: Camera): string {
        const matrix = camera.getProjectionMatrix()
        return [matrix.column0.x, matrix.column1.y, matrix.column2.x, matrix.column2.y]
            .map(value => Math.round(value * 1000)).join("/")
            + (this.walkthroughPanelVisible() || this.workspace.walkthroughCueActive ? "/tour" : "")
    }

    private walkthroughPanelVisible(): boolean {
        const root = this.voicePanel?.getSceneObject()
        if (!root) return false
        if (!this.walkthroughPanel) {
            for (let i = 0; i < root.getChildrenCount(); i++) {
                const item = root.getChild(i)
                if (item.name === "Guided Walkthrough") { this.walkthroughPanel = item; break }
            }
        }
        return this.walkthroughPanel?.enabled ?? false
    }

    private placeInformationCard(host: SceneObject, instance: AnatomicalInstance, chooseAnchor: boolean, snap: boolean,
        extractedIds: readonly string[]): boolean {
        if (!this.handles) return false
        const camera = this.workspace.camera
        const viewer = camera.getSceneObject().getTransform()
        const toViewer = viewer.getInvertedWorldTransform()
        const workspace = this.workspace.getSceneObject().getTransform()
        const attached = this.workspace.isAttachedToCell(instance.definition.id)
        const detachedTarget = attached ? null : projectAnatomy(camera, toViewer, instance)
        if (detachedTarget && (!detachedTarget.projected || !detachedTarget.intersectsFrame)) return false
        const maxCenterY = detachedTarget?.projected?.y ?? Infinity
        const orientationAt = attached ? () => workspace.getWorldRotation() : (point: vec3) => faceViewer(point, viewer)
        const frame = workspace.getWorldTransform()
        const belowTarget = (point: vec3): boolean => !attached && camera.worldSpaceToScreenSpace(point).y > maxCenterY
        const now = getTime()
        let resolve = chooseAnchor
            || !!(this.cardHasClearance && this.cardGoal && belowTarget(frame.multiplyPoint(this.cardGoal)))
        if (resolve || now >= this.nextCardLayoutAt) {
            this.nextCardLayoutAt = now + 0.20
            const controls = Number(this.workspace.workspaceLocked) + 2 * Number(this.handles.dock.enabled)
                + 4 * Number(this.form?.locatorHost.enabled ?? false) + 8 * Number(this.voiceController?.subtitles?.visible ?? false)
            const relevant = [camera.getSceneObject(), this.workspace.activeSpecimen, instance.object]
            for (const id of extractedIds) {
                const part = this.workspace.resolveInstance(id)
                if (part && part !== instance) relevant.push(part.object)
            }
            const poses = relevant.map(object => readLayoutPose(object.getTransform()))
            for (const [panel, mount] of this.communicationMounts) poses.push(readLayoutPose(panel, mount.target))
            poses.push(readLayoutPose(this.handles.frame.getTransform()))
            this.coreGripGoals.forEach((goal, i) => poses.push(readLayoutPose(this.handles!.grips[i].host.getTransform(), goal)))
            if (this.handles.dock.enabled) {
                poses.push(readLayoutPose(this.handles.dock.getTransform()))
            }
            const projection = this.projectionKey(camera)
            resolve = resolve || !this.cardHasClearance || projection !== this.cardProjection || controls !== this.cardControls
                || layoutChanged(this.cardPoses, poses)
            if (resolve) {
                this.cardProjection = projection
                this.cardPoses = poses
                this.cardControls = controls
            }
        }
        if (resolve) {
            this.cardHasClearance = false
            const toWorkspace = workspace.getInvertedWorldTransform()
            const selected = detachedTarget ?? projectAnatomy(camera, toViewer, instance)
            const attachedBounds = this.workspace.projectAttachedAnatomy(toViewer)
            const target = selected.bounds ?? attachedBounds
            if (target) {
                const obstacles: LayoutObstacle[] = [{ rect: target, kind: "target" }]
                if (attachedBounds) obstacles.push({ rect: attachedBounds, kind: "specimen" })
                for (const id of extractedIds) {
                    const part = this.workspace.resolveInstance(id)
                    if (!part || part === instance) continue
                    const bounds = projectAnatomy(camera, toViewer, part).bounds
                    if (bounds) obstacles.push({ rect: bounds, kind: "anatomy" })
                }
                const reserve = (panel: Transform | null, width: number, height: number): void => {
                    if (!panel?.getSceneObject().enabled) return
                    const scale = panel.getWorldScale()
                    const rect = projectPanel(camera, toViewer, panel.getWorldPosition(), panel.getWorldRotation(),
                        new vec3(width * scale.x, height * scale.y, 1.5 * scale.z))
                    if (rect) obstacles.push({ rect, kind: "controls" })
                }
                const communication: ViewRect[] = []
                for (const [panel, mount] of this.communicationMounts) {
                    const planned = this.communicationBounds(panel, camera, toViewer, mount.target)
                    const current = this.communicationBounds(panel, camera, toViewer)
                    if (planned) communication.push(planned)
                    if (current && (!planned || panel.getLocalPosition().distance(mount.target) > 0.15)) communication.push(current)
                }
                for (const rect of communication) obstacles.push({ rect, kind: "controls" })
                const stage = this.handles.frame.getTransform()
                const core = projectPanel(camera, toViewer, stage.getWorldTransform().multiplyPoint(coreControlCenter),
                    stage.getWorldRotation(), this.coreHasDetached ? coreFallbackSize : coreControlSize)
                if (core) obstacles.push({ rect: core, kind: "controls" })
                for (const rect of this.projectCoreGrips(camera, toViewer, true)) obstacles.push({ rect, kind: "controls" })
                if (this.inspectionBounds) obstacles.push({ rect: this.inspectionBounds, kind: "controls" })
                reserve(this.form?.locatorHost.getTransform() ?? null, 20, 7.5)
                const reference = attached ? attachedBounds ?? target : target
                const depth = Math.max(77, -selected.viewer.z - 1)
                const previous = this.cardGoal ? frame.multiplyPoint(this.cardGoal) : null
                const subtitle = this.voiceController?.subtitles?.visible
                    ? { left: 0.08, right: 0.92, top: subtitleSafeTop, bottom: 1 } : null
                const reserved = subtitle ? [...communication, subtitle] : communication
                if (subtitle) obstacles.push({ rect: subtitle, kind: "controls" })
                let placement = chooseCardPlacement(camera, toViewer, orientationAt, cardSize,
                    target, reference, depth, obstacles, previous, chooseAnchor, maxCenterY, reserved)
                if (!attached && (!placement || placement.clipping > 0.02) && depth < 112) {
                    const farther = chooseCardPlacement(camera, toViewer, orientationAt, cardSize, target, reference,
                        Math.min(112, depth + 18), obstacles, previous, true, maxCenterY, reserved)
                    if (farther && (!placement || farther.clipping < placement.clipping)) placement = farther
                }
                if (attached && (!placement || placement.clipping > 0.02)) {
                    placement = chooseCardPlacement(camera, toViewer, orientationAt, cardSize, target, reference,
                        depth, obstacles, previous, chooseAnchor, maxCenterY, subtitle ? [subtitle] : [])
                }
                if (placement && placement.anatomy > 0.025) {
                    // At high magnification the cell can fill the view. Keep a necessary overlay in front of the meshes.
                    const cardRect = placement.rect
                    let front = depth
                    for (const part of this.workspace.getAnatomicalInstances()) {
                        const projected = projectAnatomy(camera, toViewer, part)
                        if (projected.bounds && overlapArea(projected.bounds, cardRect) > 0.0001) {
                            front = Math.min(front, projected.nearestDepth - cardSize.z - 2.0)
                        }
                    }
                    if (front < depth - 1) {
                        const readable = chooseCardPlacement(camera, toViewer, orientationAt, cardSize,
                            target, reference, front, obstacles, previous, true, maxCenterY, reserved)
                        if (readable && readable.controls <= placement.controls + 0.02 && readable.clipping <= 0.02) placement = readable
                    }
                }
                if (placement && (attached || placement.clipping <= 0.02)) {
                    this.cardPlacement = placement
                    this.cardGoal = toWorkspace.multiplyPoint(placement.point)
                    this.cardHasClearance = true
                    const current = host.getTransform()
                    const bounds = projectPanel(camera, toViewer, current.getWorldPosition(), current.getWorldRotation(), cardSize)
                    if (bounds) {
                        const swept = { left: Math.min(bounds.left, placement.rect.left), right: Math.max(bounds.right, placement.rect.right),
                            top: Math.min(bounds.top, placement.rect.top), bottom: Math.max(bounds.bottom, placement.rect.bottom) }
                        snap = snap || reserved.some(rect => overlapArea(swept, rect) > 0.00005)
                    }
                }
            }
        }
        if (!this.cardHasClearance || !this.cardGoal || belowTarget(frame.multiplyPoint(this.cardGoal))) return false
        const transform = host.getTransform()
        const point = transform.getLocalPosition()
        const distance = point.distance(this.cardGoal)
        snap = snap || belowTarget(transform.getWorldPosition())
        if (snap || distance > 0.018) {
            const next = snap || distance < 0.12 ? this.cardGoal
                : vec3.lerp(point, this.cardGoal, 1 - Math.exp(-getDeltaTime() / 0.16))
            transform.setLocalPosition(next)
        }
        transform.setWorldRotation(orientationAt(transform.getWorldPosition()))
        if (snap) transform.setLocalScale(vec3.one().uniformScale(panelScale))
        return true
    }

    private updateCard(instance: AnatomicalInstance | null, state: SpecimenWorkspace["spatialState"]): void {
        if (!this.form) return
        const { cardHost, card, connector } = this.form
        if (state.manipulation || state.pendingId || (this.workspace.walkthroughCueActive && !this.cardPinned)) {
            this.cardTime = getTime()
            this.cardReveal = 0
            if (cardHost.enabled) cardHost.enabled = false
            if (connector.host.enabled) connector.host.enabled = false
            return
        }
        const entry = instance ? knowledgeFor(instance.definition.typeId, this.workspace.activeDefinition.id) : null
        if (!instance || !entry) {
            this.cardId = null
            this.cardGoal = null
            this.cardPlacement = null
            cardHost.enabled = false
            connector.host.enabled = false
            return
        }
        const selectionChanged = this.cardId !== instance.definition.id || this.cardRevision !== this.workspace.inspectionRevision
        if (selectionChanged) {
            this.cardHasClearance = true
            if (this.cardId !== instance.definition.id) {
                this.cardPinned = false
                card.buttons[0].content.text = "Pin"
            }
            this.cardId = instance.definition.id
            this.cardRevision = this.workspace.inspectionRevision
            this.cardTime = getTime()
            this.cardReveal = 0
            this.cardDismissed = false
            if (card.title.text !== entry.name) {
                card.title.text = entry.name
                this.cardTextWrites++
            }
            const kind = entry.classification ?? "Cell structure"
            if (card.kind.text !== kind) {
                card.kind.text = kind
                this.cardTextWrites++
            }
            if (card.detail.text !== entry.role) {
                card.detail.text = entry.role
                this.cardTextWrites++
            }
        }
        const remaining = 10 - (getTime() - this.cardTime)
        if (this.cardDismissed || (!this.cardPinned && remaining <= 0)) {
            cardHost.enabled = false
            connector.host.enabled = false
            return
        }
        const reopening = !cardHost.enabled && !this.automaticCardHidden && this.cardHasClearance
        const positioned = this.placeInformationCard(cardHost, instance, selectionChanged || reopening, reopening, state.extractedIds)
        this.automaticCardHidden = this.workspace.inspectionPresentationId === instance.definition.id && !this.cardPinned
            && (this.workspace.inspectionPositioning || (this.cardPlacement?.anatomy ?? 0) > 0.04)
        cardHost.enabled = positioned && !this.automaticCardHidden
        if (!cardHost.enabled) {
            if (this.automaticCardHidden) this.cardTime = getTime()
            connector.host.enabled = false
            return
        }
        this.cardReveal = limit(this.cardReveal + getDeltaTime() / motion.reveal, 0, 1)
        const reveal = this.cardReveal * (2 - this.cardReveal)
        const alpha = reveal * (this.cardPinned ? 1 : limit(remaining / motion.fade, 0, 1))
        const opacityChanged = Math.abs(alpha - this.cardAlpha) > 0.002 || alpha === 1 && this.cardAlpha !== 1
        if (opacityChanged) {
            this.cardAlpha = alpha
            card.surface.setOpacity(alpha)
            for (const label of [card.title, card.kind, card.detail]) label.opacity = alpha
            for (const { content } of card.buttons) content.opacity = alpha
            connector.material.mainPass.baseColor = new vec4(palette.cyan.x, palette.cyan.y, palette.cyan.z, alpha * 0.95)
        }
        const cardTransform = cardHost.getTransform()
        const cardFrame = cardTransform.getWorldTransform()
        const toLocal = this.sceneObject.getTransform().getInvertedWorldTransform()
        const targetTransform = instance.object.getTransform()
        const toTarget = targetTransform.getWorldTransform()
        const bounds = anatomyBounds(instance)
        const target = toTarget.multiplyPoint(bounds.center)
        const cardLocalTarget = cardTransform.getInvertedWorldTransform().multiplyPoint(target)
        const edge = Math.max(0.1, Math.abs(cardLocalTarget.x) / (informationCardWidth / 2),
            Math.abs(cardLocalTarget.y) / (informationCardHeight / 2))
        const startWorld = cardFrame.multiplyPoint(new vec3(cardLocalTarget.x / edge, cardLocalTarget.y / edge, -0.2))
        const start = toLocal.multiplyPoint(startWorld)
        const center = toLocal.multiplyPoint(target)
        // Stop at the card-facing edge of the anatomy so the arrowhead stays visible.
        const fromCenter = targetTransform.getInvertedWorldTransform().multiplyPoint(startWorld).sub(bounds.center)
        const half = bounds.size.uniformScale(0.5)
        const edgeRatio = Math.max(Math.abs(fromCenter.x) / Math.max(0.001, half.x),
            Math.abs(fromCenter.y) / Math.max(0.001, half.y), Math.abs(fromCenter.z) / Math.max(0.001, half.z))
        const tip = bounds.center.add(fromCenter.uniformScale(Math.min(0.9, 1.04 / Math.max(0.001, edgeRatio))))
        const finish = toLocal.multiplyPoint(toTarget.multiplyPoint(tip))
        const bend = vec3.lerp(start, finish, 0.4).add(new vec3(0, 0, -0.45))
        connector.host.enabled = alpha > 0.02 && this.cardGoal !== null && start.distance(center) < 55
        if (connector.host.enabled) {
            const viewer = this.workspace.camera.getSceneObject().getTransform().getWorldPosition()
            connector.setPoints(start, bend, finish, toLocal.multiplyPoint(viewer))
        }
    }

    private updateGhost(instance: AnatomicalInstance | null): void {
        if (!this.form) return
        const ghost = this.form.ghost
        ghost.host.enabled = !!instance && this.workspace.isExtracted(instance.definition.id)
        if (!instance || !ghost.host.enabled) return
        const bounds = anatomyBounds(instance)
        const pose = this.workspace.nativeWorldPose(instance)
        const size = bounds.size.mult(pose.scale)
        const transform = ghost.host.getTransform()
        transform.setWorldPosition(pose.position.add(pose.rotation.multiplyVec3(bounds.center.mult(pose.scale))))
        transform.setWorldRotation(pose.rotation)
        transform.setWorldScale(new vec3(Math.max(0.4, size.x), Math.max(0.4, size.y), Math.max(0.4, size.z)))
        const ready = this.grab?.id === instance.definition.id && this.grab.separated && this.returnDistance(instance) < snapDistanceCm
        ghost.material.mainPass.baseColor = ready
            ? new vec4(palette.amber.x, palette.amber.y, palette.amber.z, 0.82 + 0.15 * Math.sin(getTime() * 9))
            : new vec4(palette.teal.x, palette.teal.y, palette.teal.z, 0.46)
    }

    private updateRestorationFeedback(recent: readonly { action: string, instanceId: string | null }[]): void {
        if (!this.form) return
        const now = getTime()
        const pulse = this.form.restorePulse
        let restored: typeof recent[number] | undefined
        for (let index = recent.length - 1; index >= 0; index--) {
            if (recent[index].action !== "restore") continue
            restored = recent[index]
            break
        }
        if (restored && restored !== this.lastRestore) {
            this.lastRestore = restored
            const instance = restored.instanceId ? this.workspace.resolveInstance(restored.instanceId) : null
            if (instance) {
                const pose = this.workspace.nativeWorldPose(instance)
                pulse.host.getTransform().setWorldPosition(pose.position)
                const radius = Math.max(2.5, anatomyBounds(instance).size.mult(pose.scale).length * 0.55)
                pulse.host.getTransform().setWorldScale(vec3.one().uniformScale(radius))
                this.restoredUntil = now + 0.58
            }
        }
        pulse.host.enabled = now < this.restoredUntil
        if (pulse.host.enabled) pulse.material.mainPass.baseColor = new vec4(palette.teal.x, palette.teal.y, palette.teal.z,
            (this.restoredUntil - now) / 0.58)
    }

    private updateLocator(head: Transform): void {
        if (!this.form) return
        const { locatorHost, locator, acquired } = this.form
        const id = this.workspace.locatorTargetId
        const target = id ? this.workspace.resolveInstance(id) : null
        if (target && this.workspace.isExtracted(target.definition.id)) {
            const geometry = projectAnatomy(this.workspace.camera, head.getInvertedWorldTransform(), target)
            if (geometry.centerInFrame && geometry.projected && geometry.projected.x > 0.15 && geometry.projected.x < 0.85
                && geometry.projected.y > 0.15 && geometry.projected.y < 0.85) {
                this.acquiredId = target.definition.id
                this.acquiredUntil = getTime() + 1.55
                this.workspace.locate(null)
            } else {
                const dir = locatorDirection(geometry.viewer)
                const magnitude = Math.max(0.01, Math.abs(dir.x), Math.abs(dir.y))
                const screen = new vec2(0.5 + 0.22 * dir.x / magnitude, 0.5 + 0.26 * dir.y / magnitude)
                const arrow = { left: "‹", right: "›", up: "↑", down: "↓" }[dir.side]
                const wasVisible = locatorHost.enabled
                locatorHost.enabled = true
                locator.text = arrow + "  " + (dir.behind ? "Behind · " : "") + target.definition.name
                const transform = locatorHost.getTransform()
                const position = this.workspace.camera.screenSpaceToWorldSpace(screen, 74)
                transform.setWorldPosition(wasVisible ? vec3.lerp(transform.getWorldPosition(), position,
                    Math.min(1, getDeltaTime() * 15)) : position)
                locatorHost.getTransform().setWorldRotation(head.getWorldRotation())
            }
        } else if (id) this.workspace.locate(null)
        if (!this.workspace.locatorTargetId) locatorHost.enabled = false

        const found = this.acquiredId ? this.workspace.resolveInstance(this.acquiredId) : null
        acquired.host.enabled = !!found && !!this.acquiredId && this.workspace.isExtracted(this.acquiredId) && getTime() < this.acquiredUntil
        if (found && acquired.host.enabled) {
            const bounds = anatomyBounds(found)
            const transform = found.object.getTransform()
            const radius = Math.max(2, bounds.size.mult(transform.getWorldScale()).length * 0.55)
            acquired.host.getTransform().setWorldPosition(transform.getWorldTransform().multiplyPoint(bounds.center))
            acquired.host.getTransform().setWorldRotation(head.getWorldRotation().multiply(quat.fromEulerAngles(Math.PI / 2, 0, 0)))
            acquired.host.getTransform().setWorldScale(vec3.one().uniformScale(radius))
        }
    }
}
