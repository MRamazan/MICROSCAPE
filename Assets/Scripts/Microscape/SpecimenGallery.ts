import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button"
import { Interactor, InteractorInputType } from "InteractionKit.lspkg/Core/Interactor/Interactor"
import { TextAlignment } from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import { addContentToElement } from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import { FlexItem } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import { FlexLayout } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import { FlexAlign, FlexDirection, FlexJustify } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import { CanvasController } from "UIKit.lspkg/Scripts/Utility/CanvasController"
import { createChildSceneObjectWithParentLayer as child } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import { applyInstrumentFont, holoButton, holoControlPlate, holoSurface, palette } from "./Holographic"
import type { InstrumentTextRole } from "./Holographic"
import { animalCell, plantCell, SpecimenDefinition, specimenCatalog } from "./SpecimenCatalog"
import { SpecimenWorkspace } from "./SpecimenWorkspace"
import { makeLines, ring } from "./SpatialVisuals"

const launchSeconds = 0.74
const exitSeconds = 0.18
const galleryWidth = 46
const galleryHeight = 30
const specimenBayWidth = 21
const specimenBayHeight = 18
const miniatureWidth = 15
const stagePosition = new vec3(0, 9, 3)

type Caption = ReturnType<typeof addContentToElement>

function requireHost(parent: SceneObject, name: string): SceneObject {
    for (let index = 0; index < parent.getChildrenCount(); index++) {
        const object = parent.getChild(index)
        if (object.name === name) return object
    }
    throw new Error("Missing gallery scene host: " + name)
}

function flex(host: SceneObject, width: number, height: number, direction: FlexDirection,
    justify: FlexJustify, gap: number): FlexLayout {
    const layout = host.createComponent(FlexLayout.getTypeName()) as FlexLayout
    layout.direction = direction
    layout.width = width
    layout.height = height
    layout.justifyContent = justify
    layout.alignItems = FlexAlign.Center
    layout.columnGap = gap
    layout.rowGap = gap
    return layout
}

function slot(host: SceneObject, name: string, width: number, height: number): SceneObject {
    const object = child(name, host)
    const item = object.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = width
    item.overrideHeight = height
    item.flexShrink = 0
    return object
}

function caption(host: SceneObject, text: string, width: number, height: number, size: number, color: vec4,
    alignment = TextAlignment.Left, role: InstrumentTextRole = "body"): Caption {
    const label = addContentToElement(host, {
        text, textSize: size, sizeOverride: new vec2(width, height), textAlignment: alignment,
    })
    label.useTextColorOverride = true
    label.textColorOverride = color
    const apply = () => applyInstrumentFont(label.textComponent ?? null, role)
    label.onInitialized.add(apply)
    apply()
    return label
}

function action(host: SceneObject, label: string, width: number, press: () => void, guardPinch = false) {
    const button = host.createComponent(Button.getTypeName()) as Button
    button.size = new vec3(width, 3.05, 0.8)
    holoButton(button)
    button.initialize()
    if (guardPinch) {
        const starts = new Map<Interactor, number>()
        button.onTriggerDown.add(event => starts.set(event.interactor, getTime()))
        button.onTriggerEndOutside.add(event => starts.delete(event.interactor))
        button.onTriggerCanceled.add(event => starts.delete(event.interactor))
        button.onTriggerUp.add(event => {
            const started = starts.get(event.interactor)
            starts.delete(event.interactor)
            // Brief hand contacts during a pinch release can produce additional trigger pairs in Preview.
            const hand = (event.interactor.inputType & InteractorInputType.BothHands) !== 0
            if (!hand || (started !== undefined && getTime() - started >= 0.075)) press()
        })
    } else {
        button.onTriggerUp.add(press)
    }
    const text = caption(host, label, width - 0.35, 3.0, 52, palette.ice, TextAlignment.Center, "control")
    return { button, text }
}

function ease(progress: number): number { return 1 - (1 - progress) ** 3 }

function nativeWidth(host: SceneObject, miniature: SceneObject): number {
    const inverse = host.getTransform().getInvertedWorldTransform()
    const pending = [miniature]
    let left = Infinity
    let right = -Infinity
    while (pending.length) {
        const object = pending.pop()!
        const transform = object.getTransform().getWorldTransform()
        for (const visual of object.getComponents("Component.RenderMeshVisual") as RenderMeshVisual[]) {
            const { aabbMin: min, aabbMax: max } = visual.mesh
            for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
                const widthCoordinate = inverse.multiplyPoint(transform.multiplyPoint(new vec3(x, y, z))).x
                left = Math.min(left, widthCoordinate)
                right = Math.max(right, widthCoordinate)
            }
        }
        for (let index = 0; index < object.getChildrenCount(); index++) pending.push(object.getChild(index))
    }
    return right - left
}

@component
export class SpecimenGallery extends BaseScriptComponent {
    @input workspace: SpecimenWorkspace
    @input thumbnail: ObjectPrefab
    @input holoMaterial: Material
    @input @allowUndefined plantHero: ObjectPrefab
    @input @allowUndefined plantThumbnail: ObjectPrefab
    @input @allowUndefined cyanobacteriumHero: ObjectPrefab
    @input @allowUndefined cyanobacteriumThumbnail: ObjectPrefab
    @input @allowUndefined neuronHero: ObjectPrefab
    @input @allowUndefined neuronThumbnail: ObjectPrefab
    @input @allowUndefined neutrophilHero: ObjectPrefab
    @input @allowUndefined neutrophilThumbnail: ObjectPrefab
    @input @allowUndefined redBloodCellHero: ObjectPrefab
    @input @allowUndefined redBloodCellThumbnail: ObjectPrefab
    @input @allowUndefined spermCellHero: ObjectPrefab
    @input @allowUndefined spermCellThumbnail: ObjectPrefab

    private gallery: ReturnType<SpecimenGallery["build"]> | null = null
    private workspaceVisibility: { object: SceneObject, enabled: boolean }[] = []
    private opened = false
    private startupHandled = false
    private motion: { kind: "arrive" | "leave", started: number } | null = null
    private page = 0
    private previewObject: SceneObject | null = null
    private readonly previews = new Map<string, { object: SceneObject, width: number }>()
    private previewWidth = 1
    private entries: readonly SpecimenDefinition[] = [animalCell]
    private readonly prefabs = new Map<string, { hero: ObjectPrefab, thumbnail: ObjectPrefab }>()

    get galleryVisible(): boolean { return this.opened }
    get transitionActive(): boolean { return this.motion !== null }
    get availableSpecimens(): readonly SpecimenDefinition[] { return this.entries }
    get retainedMiniatureCount(): number { return this.previews.size }
    get galleryEntry(): SpecimenDefinition { return this.availableSpecimens[this.page] ?? animalCell }

    onAwake(): void {
        this.createEvent("OnStartEvent").bind(() => {
            if (global.deviceInfoSystem.isEditor()) {
                const entries: [string, ObjectPrefab, ObjectPrefab][] = [
                    [plantCell.id, this.plantHero, this.plantThumbnail],
                    ["cyanobacterium", this.cyanobacteriumHero, this.cyanobacteriumThumbnail],
                    ["neuron", this.neuronHero, this.neuronThumbnail],
                    ["neutrophil", this.neutrophilHero, this.neutrophilThumbnail],
                    ["red-blood-cell", this.redBloodCellHero, this.redBloodCellThumbnail],
                    ["sperm-cell", this.spermCellHero, this.spermCellThumbnail],
                ]
                for (const [id, hero, thumbnail] of entries) {
                    if (hero && thumbnail) this.prefabs.set(id, { hero, thumbnail })
                }
            }
            this.entries = specimenCatalog.filter(entry => !entry.developmentOnly || this.prefabs.has(entry.id))
            this.gallery = this.build()
            this.showEntry()
            if (this.startupHandled) this.showWorkspace()
        })
        this.createEvent("LateUpdateEvent").bind(() => {
            if (!this.gallery) return
            if (!this.startupHandled) {
                if (!this.workspace.ready) return
                this.openGallery()
            }
            this.updateMotion()
        })
    }

    selectGalleryEntry(id: string): boolean {
        const page = this.availableSpecimens.findIndex(entry => entry.id === id)
        if (page < 0 || !this.gallery) return false
        if (page !== this.page) {
            this.page = page
            this.showEntry()
        }
        return true
    }

    stepGallery(direction: -1 | 1): boolean {
        if (!this.opened || this.entries.length < 2) return false
        const next = (this.page + direction + this.entries.length) % this.entries.length
        return this.selectGalleryEntry(this.entries[next].id)
    }

    enterWorkspace(animate = true): void {
        if (!this.gallery) {
            this.startupHandled = true
            return
        }
        this.startupHandled = true
        if (!this.opened) {
            this.showWorkspace()
            this.finishMotion()
            return
        }
        const entry = this.galleryEntry
        if (!this.workspace.switchSpecimen(entry, this.prefabs.get(entry.id)?.hero)) {
            this.gallery.launchButton.text.text = "Unavailable"
            return
        }
        this.opened = false
        this.gallery.launchButton.button.inactive = true
        this.showWorkspace()
        this.gallery.returnControl.enabled = true
        if (animate) {
            this.motion = { kind: "leave", started: getTime() }
        } else {
            this.finishMotion()
        }
        console.log("[MICROSCAPE Gallery] Opened " + entry.name + ".")
    }

    openGallery(): void {
        if (!this.gallery || this.opened || this.workspace.manipulationActive) return
        this.startupHandled = true
        this.opened = true
        this.workspace.setGalleryOpen(true)
        this.selectGalleryEntry(this.workspace.activeDefinition.id)
        this.gallery.returnControl.enabled = false
        const root = this.workspace.getSceneObject()
        const companions = ["Spatial Controls", "Voice Feasibility"]
            .map(name => requireHost(root, name))
        this.workspaceVisibility = [this.workspace.activeSpecimen, this.workspace.extractedAnatomy, ...companions]
            .map(object => ({ object, enabled: object.enabled }))
        this.workspaceVisibility.forEach(({ object }) => { object.enabled = false })
        this.gallery.stage.enabled = true
        this.gallery.launchButton.button.inactive = false
        this.motion = { kind: "arrive", started: getTime() }
        this.updateMotion()
        console.log("[MICROSCAPE Gallery] Opened the specimen gallery.")
    }

    private showWorkspace(): void {
        this.workspace.setGalleryOpen(false)
        this.workspaceVisibility.forEach(({ object, enabled }) => { object.enabled = enabled })
        this.workspaceVisibility = []
        if (this.gallery) this.gallery.returnControl.enabled = true
    }

    private showEntry(): void {
        const gallery = this.gallery
        if (!gallery) return
        const entry = this.galleryEntry
        gallery.labels[0].text = entry.galleryTitle ?? entry.name
        gallery.labels[1].text = entry.description
        gallery.launchButton.text.text = "Open workspace"
        gallery.section.text = entry.developmentOnly ? "Development" : "Specimen library"
        if (gallery.pageLabel) gallery.pageLabel.text = `${this.page + 1}/${this.entries.length}`
        gallery.miniature.getTransform().setLocalScale(vec3.one())
        gallery.miniature.getTransform().setLocalRotation(quat.quatIdentity())
        let preview = this.previews.get(entry.id)
        if (!preview) {
            const prefab = this.prefabs.get(entry.id)?.thumbnail ?? this.thumbnail
            const object = prefab.instantiate(gallery.miniature)
            preview = { object, width: Math.max(0.01, nativeWidth(gallery.miniature, object)) }
            this.previews.set(entry.id, preview)
        }
        if (this.previewObject && !this.previewObject.isSame(preview.object)) this.previewObject.enabled = false
        this.previewObject = preview.object
        this.previewObject.enabled = true
        this.previewWidth = preview.width
        this.previews.delete(entry.id)
        this.previews.set(entry.id, preview)
        if (this.previews.size > 2) {
            const staleId = this.previews.keys().next().value!
            this.previews.get(staleId)?.object.destroy()
            this.previews.delete(staleId)
        }
        gallery.miniature.getTransform().setLocalScale(vec3.one().uniformScale(miniatureWidth / this.previewWidth))
        gallery.miniature.getTransform().setLocalRotation(quat.fromEulerAngles(entry.presentationPitch, -0.26, 0))
    }

    private build() {
        const stage = requireHost(this.sceneObject, "Gallery Stage")
        const frame = requireHost(stage, "Gallery Frame")
        const layout = requireHost(stage, "Gallery Layout")
        const launch = requireHost(stage, "Gallery Launch")
        const returnControl = requireHost(this.sceneObject, "Gallery Return")
        stage.getTransform().setLocalPosition(stagePosition)
        const surface = holoSurface(frame, "Curved specimen catalog", this.holoMaterial, galleryWidth, galleryHeight,
            { accent: palette.cyan, depth: 2.9 })

        // The title and body sit on parallel text and hit planes in front of the curved backing.
        launch.getTransform().setLocalPosition(new vec3(0, 9.3, 0.19))
        new CanvasController(launch).ensure(new vec2(38, 5.6))
        const header = flex(launch, 38, 5.6, FlexDirection.Row, FlexJustify.Start, 1.65)
        const symbol = slot(launch, "MICROSCAPE optical symbol", 4, 4)
        const point = (index: number, radius: number) => {
            const angle = (Math.PI / 3) * index
            return new vec3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.06)
        }
        const hexagon = Array.from({ length: 7 }, (_, index) => point(index, 1.74))
        makeLines(symbol, "Refracted aperture", this.holoMaterial, palette.cyan,
            [hexagon, [point(0, 1.74), point(2, 1.74), point(4, 1.74), point(0, 1.74)],
                [new vec3(-0.45, 0, 0.07), new vec3(0.45, 0, 0.07)],
                [new vec3(0, -0.45, 0.07), new vec3(0, 0.45, 0.07)]])
        const brand = slot(launch, "MICROSCAPE wordmark", 21, 4.4)
        caption(brand, "MICROSCAPE", 21, 4.4, 83, palette.ice, TextAlignment.Left, "brand")
        const section = slot(launch, "Specimen library section", 11, 3.0)
        const sectionLabel = caption(section, "Specimen library", 11, 3.0, 43, palette.ice, TextAlignment.Right, "heading")
        header.refreshChildren()

        layout.getTransform().setLocalPosition(new vec3(0, -2.4, 0.17))
        new CanvasController(layout).ensure(new vec2(38, 19))
        const body = flex(layout, 38, 19, FlexDirection.Row, FlexJustify.Center, 2.1)
        const bay = slot(layout, "Animal cell display bay", specimenBayWidth, specimenBayHeight)
        const miniature = child("Animal cell miniature", bay)
        miniature.getTransform().setLocalPosition(new vec3(0, 0.2, 5.7))
        const track = child("Specimen stage calibration", bay)
        track.getTransform().setLocalPosition(new vec3(0, -5.7, 2.0))
        const calibratedArcs = Array.from({ length: 6 }, (_, index) => {
            const start = (index * Math.PI) / 3
            return ring(7.25, start + 0.055, start + Math.PI / 3 - 0.055, 0)
        })
        const ticks = Array.from({ length: 24 }, (_, index) => {
            const angle = index * Math.PI / 12
            return [new vec3(7.3 * Math.sin(angle), 0, 7.3 * Math.cos(angle)),
                new vec3(7.72 * Math.sin(angle), 0, 7.72 * Math.cos(angle))]
        })
        makeLines(track, "Optical sample stage", this.holoMaterial, palette.teal,
            [...calibratedArcs, ...ticks, ring(6.65, 0, Math.PI * 2, -0.28)])

        const nameplate = slot(layout, "Specimen catalog entry", 16, 18)
        const column = flex(nameplate, 16, 18, FlexDirection.Column, FlexJustify.Center, 0.65)
        const name = caption(slot(nameplate, "Specimen name", 16, 5.1), animalCell.name, 16, 5.1, 71, palette.ice,
            TextAlignment.Left, "heading")
        const details = caption(slot(nameplate, "Specimen description", 16, 5.8),
            animalCell.description, 16, 5.8, 53, palette.ice)
        const primary = slot(nameplate, "Open Workspace", 15.7, 3.55)
        holoControlPlate(primary, this.holoMaterial, 15.7, 3.05, palette.teal, palette.glass, 1)
        const launchButton = action(primary, "Open workspace", 15.7, () => this.enterWorkspace(), true)
        column.refreshChildren()
        body.refreshChildren()
        let pageLabel: Caption | null = null
        if (this.entries.length > 1) {
            // Inset the entire row beneath the miniature, clear of the panel edge and workspace entry.
            const pagination = child("Gallery Pagination", stage)
            pagination.getTransform().setLocalPosition(new vec3(-10.8, -12.35, 0.38))
            for (const [label, direction] of [["Previous", -1], ["Next", 1]] as const) {
                const button = child(label + " Specimen", pagination)
                button.getTransform().setLocalPosition(new vec3(direction * 6.4, 0, 0))
                holoControlPlate(button, this.holoMaterial, 8.3, 3.05, palette.cyan, palette.glass, 1)
                action(button, label, 8.3, () => { this.stepGallery(direction) }, true)
            }
            const page = child("Gallery Page", pagination)
            holoControlPlate(page, this.holoMaterial, 4.1, 3.05, palette.cyan, palette.glass, 1)
            pageLabel = caption(page, "", 3.9, 3.0, 48, palette.ice, TextAlignment.Center, "number")
        }

        new CanvasController(returnControl).ensure(new vec2(12.4, 3.05))
        holoControlPlate(returnControl, this.holoMaterial, 12.4, 3.05, palette.teal)
        action(returnControl, "‹ Specimens", 12.4, () => this.openGallery())
        returnControl.enabled = false
        stage.enabled = false
        return { stage, miniature, surface, returnControl, launchButton, pageLabel, section: sectionLabel, aperture: symbol.getTransform(),
            labels: [name, details, launchButton.text] }
    }

    private updateMotion(): void {
        const gallery = this.gallery
        const motion = this.motion
        if (!gallery || !motion) return
        const progress = Math.min(1, Math.max(0, (getTime() - motion.started)
            / (motion.kind === "arrive" ? launchSeconds : exitSeconds)))
        const settled = motion.kind === "arrive" ? ease(progress) : 1 - progress
        gallery.surface.setOpacity(0.28 + 0.72 * settled)
        const specimenReveal = motion.kind === "arrive" ? ease(Math.max(0, (progress - 0.13) / 0.87)) : settled
        gallery.labels.forEach(label => { label.opacity = 0.19 + 0.81 * specimenReveal })
        gallery.aperture.setLocalScale(vec3.one().uniformScale(1 + 0.30 * (1 - settled)))
        const prop = gallery.miniature.getTransform()
        prop.setLocalScale(vec3.one().uniformScale((miniatureWidth / this.previewWidth) * (0.86 + 0.14 * settled)))
        prop.setLocalRotation(quat.fromEulerAngles(this.galleryEntry.presentationPitch, -0.26 * (1 - settled), 0.08 * (1 - settled)))
        const stage = gallery.stage.getTransform()
        stage.setLocalPosition(stagePosition.add(new vec3(0, -0.9 * (1 - settled), -2.5 * (1 - settled))))
        if (progress >= 1) this.finishMotion()
    }

    private finishMotion(): void {
        this.motion = null
        if (!this.gallery) return
        if (!this.opened) this.gallery.stage.enabled = false
        this.gallery.stage.getTransform().setLocalPosition(stagePosition)
    }
}
