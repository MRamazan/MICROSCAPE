import Event from "InteractionKit.lspkg/Utils/Event"
import { AnatomicalInstance, AnatomicalRegistry, LocalPose, readLocalPose } from "./AnatomicalRegistry"
import { anatomyBounds, coordinates, orientation, projectAnatomy } from "./AnatomyGeometry"
import { AnatomyHighlight, HighlightMode } from "./AnatomyHighlight"
import { animalCell, SpecimenDefinition } from "./SpecimenCatalog"
import { WorkspaceFraming } from "./WorkspaceFraming"
import { AnatomyInspection, planInspection } from "./AnatomyInspection"
import type { InspectionRequest } from "./AnatomyInspection"
import type { ViewRect } from "./AdaptiveCardLayout"

const initialDistanceCm = 100
const initialDropCm = 17
export type ManipulationMode = "anatomy" | "move" | "rotate" | "scale"
export type InteractionSource = "manual" | "ai"
type InteractionAction = "select" | "propose" | "extract" | "manipulate" | "locate" | "restore" | "reset" | "clear"
type HighlightResult =
    | { readonly ok: true, readonly highlightedInstanceId: string | null }
    | { readonly ok: false, readonly reason: string }

interface Restoration {
    readonly instance: AnatomicalInstance
    readonly position: vec3
    readonly rotation: quat
    readonly scale: vec3
    readonly started: number
    readonly source: InteractionSource
}

interface SpecimenSlot {
    readonly container: SceneObject
    readonly registry: AnatomicalRegistry
    readonly defaultPose: LocalPose
    pose: LocalPose
    detachedParking?: SceneObject
}

interface SpecimenSnapshot {
    readonly pose: LocalPose
    readonly detached: readonly { id: string, pose: LocalPose }[]
}

function findSpecimenRoot(root: SceneObject, name: string, topLevelNodes: ReadonlySet<string>): SceneObject | null {
    if (root.name === name) {
        let matched = 0
        for (let index = 0; index < root.getChildrenCount(); index++) {
            if (topLevelNodes.has(root.getChild(index).name)) matched++
        }
        if (matched === topLevelNodes.size) return root
    }
    for (let index = 0; index < root.getChildrenCount(); index++) {
        const result = findSpecimenRoot(root.getChild(index), name, topLevelNodes)
        if (result) return result
    }
    return null
}

function setPose(transform: Transform, pose: LocalPose): void {
    transform.setLocalPosition(pose.position)
    transform.setLocalRotation(pose.rotation)
    transform.setLocalScale(pose.scale)
}

@component
export class SpecimenWorkspace extends BaseScriptComponent {
    @input camera: Camera
    @input anatomyRoot: SceneObject
    @input activeSpecimen: SceneObject
    @input extractedAnatomy: SceneObject

    private registry: AnatomicalRegistry | null = null
    private specimen = animalCell
    private readonly specimens = new Map<string, SpecimenSlot>()
    private readonly specimenSnapshots = new Map<string, SpecimenSnapshot>()
    private placed = false
    private framing: WorkspaceFraming | null = null
    private galleryOpen = false
    private highlighted: AnatomicalInstance | null = null
    private walkthroughFocus: readonly AnatomicalInstance[] = []
    private walkthroughCue = false
    private hover: AnatomicalInstance | null = null
    private highlightMode: HighlightMode | null = null
    private selectedId: string | null = null
    private pendingId: string | null = null
    private recent: string[] = []
    private readonly recentInteractions: { action: InteractionAction, instanceId: string | null, source: InteractionSource }[] = []
    private lastExtractedId: string | null = null
    private lastManipulatedId: string | null = null
    private lock: { id: string, mode: ManipulationMode } | null = null
    private defaultPose: LocalPose | null = null
    private highlightPresentation: AnatomyHighlight | null = null
    private readonly restoring = new Map<string, Restoration>()
    private readonly inspection = new AnatomyInspection()
    private inspectionSelectionRevision = -1
    inspectionKeepouts: (() => { required: ViewRect[], unpinnedCard: ViewRect | null }) | null = null
    get automaticInspection() { return this.inspection.state }
    get rotatingInspectionId() { return this.inspection.activeId }
    get inspectionPositioning() { return this.inspection.positioning }
    get inspectionPresentationId() {
        return this.inspection.activeId ?? (this.inspectionSelectionRevision === this.inspectionRevision ? this.inspection.subjectId : null)
    }
    private readonly selectionChanged = new Event<string | null>()
    private readonly specimenChanged = new Event<string>()
    private readonly specimenEvicted = new Event<string>()
    readonly onSelectionChanged = this.selectionChanged.publicApi()
    readonly onSpecimenChanged = this.specimenChanged.publicApi()
    readonly onSpecimenEvicted = this.specimenEvicted.publicApi()
    get retainedSpecimenCount(): number { return this.specimens.size }
    specimenRevision = 0
    inspectionRevision = 0
    locatorTargetId: string | null = null

    onAwake(): void {
        this.createEvent("OnStartEvent").bind(() => {
            this.registry = new AnatomicalRegistry(animalCell, this.anatomyRoot)
            this.defaultPose = readLocalPose(this.activeSpecimen.getTransform())
            this.specimens.set(animalCell.id, { container: this.anatomyRoot, registry: this.registry,
                defaultPose: this.defaultPose, pose: this.defaultPose })
            this.framing = new WorkspaceFraming(this.getSceneObject().getTransform(), this.camera, () => this.measureWorkspaceFrame())
            for (const issue of this.registry.issues) console.warn("[MICROSCAPE] " + issue)
        })
        this.createEvent("UpdateEvent").bind(() => {
            const now = getTime()
            this.updateRestoration(now)
            this.inspection.update(now)
        })
        this.createEvent("OnDestroyEvent").bind(() => this.inspection.clear())
        // Sample the tracked pose once after the first frame's camera update.
        const placement = this.createEvent("LateUpdateEvent")
        placement.bind(() => {
            const head = this.camera.getSceneObject().getTransform()
            const forward = head.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
            const heading = quat.fromEulerAngles(0, Math.atan2(-forward.x, -forward.z), 0)
            const offset = heading.multiplyVec3(new vec3(0, -initialDropCm, -initialDistanceCm))
            const workspace = this.getSceneObject().getTransform()
            workspace.setWorldPosition(head.getWorldPosition().add(offset))
            workspace.setWorldRotation(heading)
            this.placed = true
            placement.enabled = false
        })
        this.createEvent("LateUpdateEvent").bind(() => {
            if (this.placed) this.framing?.update(getTime(), getDeltaTime(), this.galleryOpen || this.lock !== null || this.restoring.size > 0)
            this.refreshHighlightPresentation()
        })
    }

    get workspaceLocked(): boolean { return this.framing?.locked ?? false }
    get ready(): boolean { return this.placed && this.registry !== null }
    get manipulationActive(): boolean { return this.lock !== null }
    get framingInMotion(): boolean { return this.framing?.moving ?? false }
    get activeDefinition(): SpecimenDefinition { return this.specimen }
    get activeBoundary(): AnatomicalInstance | null { return this.resolveInstance(this.specimen.boundaryId) }

    switchSpecimen(definition: SpecimenDefinition, prefab?: ObjectPrefab): boolean {
        if (definition.id === this.specimen.id) return true
        if (!this.galleryOpen || this.lock || this.restoring.size || !this.defaultPose
            || (definition.developmentOnly && !global.deviceInfoSystem.isEditor())) return false

        const previous = this.specimens.get(this.specimen.id)
        if (!previous) return false
        let next = this.specimens.get(definition.id)
        if (!next) {
            if (!prefab) return false
            const container = prefab.instantiate(this.activeSpecimen)
            const topLevelNodes = new Set(definition.anatomy.filter(node => !node.parentId).map(node => node.nodeName))
            const root = findSpecimenRoot(container, definition.rootName, topLevelNodes)
            if (!root) { container.destroy(); return false }
            const registry = new AnatomicalRegistry(definition, root)
            const boundary = registry.resolve(definition.boundaryId)
            if (!boundary || registry.issues.length) {
                console.warn("[MICROSCAPE] Specimen binding failed. " + registry.issues.join(" "))
                container.destroy()
                return false
            }
            const space = this.activeSpecimen.getTransform()
            const bounds = definition.frameWholeAnatomy ? this.boundsInSpace(registry.all(), space) : null
            const nativeWidth = bounds ? bounds.max.x - bounds.min.x : this.boundaryWidth(boundary, space)
            if (!Number.isFinite(nativeWidth) || nativeWidth < 0.01) { container.destroy(); return false }
            const presentationRotation = quat.fromEulerAngles(definition.presentationPitch, 0, 0)
            const displayScale = definition.displayWidthCm / nativeWidth
            if (bounds) {
                const center = bounds.min.add(bounds.max).uniformScale(0.5)
                const host = container.getTransform()
                // Leave room for the ring below the thin horizontal anatomy in the initial pose.
                const clearance = presentationRotation.invert().multiplyVec3(new vec3(0, 8.5 / displayScale, 0))
                host.setLocalPosition(host.getLocalPosition().sub(center).add(clearance))
            }
            const defaultPose: LocalPose = { position: vec3.zero(),
                rotation: presentationRotation, scale: vec3.one().uniformScale(displayScale) }
            next = { container, registry, defaultPose, pose: this.specimenSnapshots.get(definition.id)?.pose ?? defaultPose }
            this.specimens.set(definition.id, next)
            console.log("[MICROSCAPE] Specimen bound " + JSON.stringify({ id: definition.id, nativeWidth,
                scale: defaultPose.scale.x, instances: registry.all().length }))
        }

        this.clearHighlight()
        this.setHovered(null)
        const transform = this.activeSpecimen.getTransform()
        previous.pose = readLocalPose(transform)
        const detached = previous.registry.all().filter(item => item.object.getParent()?.isSame(this.extractedAnatomy))
        if (detached.length) {
            if (!previous.detachedParking) {
                previous.detachedParking = global.scene.createSceneObject("Parked " + this.specimen.name + " anatomy")
                previous.detachedParking.setParent(this.extractedAnatomy)
                previous.detachedParking.enabled = false
            }
            for (const item of detached) item.object.setParentPreserveWorldTransform(previous.detachedParking)
        }
        previous.container.enabled = false
        this.registry = next.registry
        this.specimen = definition
        this.defaultPose = next.defaultPose
        setPose(transform, next.pose)
        next.container.enabled = true
        if (next.detachedParking) {
            for (const item of next.registry.all()) {
                if (item.object.getParent()?.isSame(next.detachedParking)) {
                    item.object.setParentPreserveWorldTransform(this.extractedAnatomy)
                }
            }
        }
        this.restoreSpecimenSnapshot(definition.id, next.registry)
        // The authored animal remains loaded. Keep one imported hero warm, or the active imported hero.
        if (definition.id !== animalCell.id) {
            for (const id of this.specimens.keys()) this.evictInactiveImportedSpecimen(id)
        }
        this.recent = []
        this.recentInteractions.length = 0
        this.lastExtractedId = null
        this.lastManipulatedId = null
        this.locatorTargetId = null
        this.specimenRevision++
        this.inspectionRevision++
        this.specimenChanged.invoke(definition.id)
        return true
    }

    evictInactiveImportedSpecimen(id: string): boolean {
        if (id === animalCell.id || id === this.specimen.id) return false
        const slot = this.specimens.get(id)
        if (!slot) return false
        const parking = slot.detachedParking
        const detached = parking ? slot.registry.all().filter(instance => instance.object.getParent()?.isSame(parking))
            .map(instance => {
                const transform = instance.object.getTransform()
                return { id: instance.definition.id, pose: { position: transform.getWorldPosition(),
                    rotation: transform.getWorldRotation(), scale: transform.getWorldScale() } }
            }) : []
        this.specimenSnapshots.set(id, { pose: slot.pose, detached })
        this.specimenEvicted.invoke(id)
        parking?.destroy()
        slot.container.destroy()
        this.specimens.delete(id)
        return true
    }

    private restoreSpecimenSnapshot(id: string, registry: AnatomicalRegistry): void {
        const snapshot = this.specimenSnapshots.get(id)
        if (!snapshot) return
        for (const saved of snapshot.detached) {
            const instance = registry.resolve(saved.id)
            if (!instance?.definition.extractable) continue
            instance.object.setParentPreserveWorldTransform(this.extractedAnatomy)
            const transform = instance.object.getTransform()
            transform.setWorldPosition(saved.pose.position)
            transform.setWorldRotation(saved.pose.rotation)
            transform.setWorldScale(saved.pose.scale)
        }
        this.specimenSnapshots.delete(id)
    }

    private boundaryWidth(boundary: AnatomicalInstance, space: Transform): number {
        const bounds = this.boundsInSpace([boundary], space)
        return bounds.max.x - bounds.min.x
    }

    private boundsInSpace(instances: readonly AnatomicalInstance[], space: Transform) {
        const inverse = space.getInvertedWorldTransform()
        let minimum = new vec3(Infinity, Infinity, Infinity)
        let maximum = new vec3(-Infinity, -Infinity, -Infinity)
        for (const instance of instances) {
            const { min, max } = anatomyBounds(instance)
            const frame = instance.object.getTransform().getWorldTransform()
            for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
                const point = inverse.multiplyPoint(frame.multiplyPoint(new vec3(x, y, z)))
                minimum = new vec3(Math.min(minimum.x, point.x), Math.min(minimum.y, point.y), Math.min(minimum.z, point.z))
                maximum = new vec3(Math.max(maximum.x, point.x), Math.max(maximum.y, point.y), Math.max(maximum.z, point.z))
            }
        }
        return { min: minimum, max: maximum }
    }

    projectAttachedAnatomy(toViewer: mat4) {
        const boundary = this.activeBoundary
        const parts = !this.specimen.frameWholeAnatomy && boundary && this.isAttachedToCell(boundary.definition.id)
            ? [boundary] : this.getAnatomicalInstances().filter(part => this.isAttachedToCell(part.definition.id))
        return parts.reduce<ReturnType<typeof projectAnatomy>["bounds"]>((union, part) => {
            const rect = projectAnatomy(this.camera, toViewer, part).bounds
            if (!rect) return union
            if (!union) return rect
            return { left: Math.min(union.left, rect.left), right: Math.max(union.right, rect.right),
                top: Math.min(union.top, rect.top), bottom: Math.max(union.bottom, rect.bottom) }
        }, null)
    }

    setWorkspaceLocked(locked: boolean): void {
        if (this.placed && !this.galleryOpen && !this.lock) this.framing?.setLocked(locked)
    }

    recenterWorkspace(): void {
        if (this.placed && !this.galleryOpen && !this.lock) this.framing?.recenter()
    }

    setGalleryOpen(open: boolean): void {
        if (this.galleryOpen === open) return
        if (open) this.inspection.clear()
        this.galleryOpen = open
        if (open) this.setWalkthroughHighlight([])
        if (!open && this.workspaceLocked) this.framing?.recenter()
    }

    private measureWorkspaceFrame(): { center: vec3, distanceCm: number } {
        const workspace = this.getSceneObject().getTransform()
        const root = workspace.getInvertedWorldTransform()
        const cell = this.activeSpecimen.getTransform()
        const anchor = cell.getLocalPosition()
        const membrane = this.activeBoundary
        let width = this.specimen.displayWidthCm * cell.getLocalScale().x / this.baseScale
        if (this.specimen.frameWholeAnatomy) {
            const attached = this.getAnatomicalInstances().filter(part => this.isAttachedToCell(part.definition.id))
            const bounds = this.boundsInSpace(attached, workspace)
            if (attached.length) width = Math.max(width * 0.8, bounds.max.x - bounds.min.x)
        } else if (membrane && this.isAttachedToCell(this.specimen.boundaryId)) {
            width = Math.max(width * 0.8, this.boundaryWidth(membrane, workspace))
        }
        const near = this.getAnatomicalInstances().filter(instance => this.isExtracted(instance.definition.id))
            .map(instance => root.multiplyPoint(instance.object.getTransform().getWorldPosition()))
            .filter(position => position.distance(anchor) < 28)
        const nearbyBias = near.length ? near.reduce((sum, position) => sum + position.x - anchor.x, 0) / near.length * 0.12 : 0
        const center = anchor.add(new vec3(nearbyBias, 1.8, 0))
        // Leave space for the lower grips and upper reading controls. Distant parts remain available through Locate.
        return { center, distanceCm: Math.min(107, Math.max(98, 92 + Math.max(0, width - 34) * 0.55)) }
    }

    configureHighlightPresentation(parent: SceneObject, material: Material): void {
        if (this.highlightPresentation || !material) return
        this.highlightPresentation = new AnatomyHighlight(parent, material, this.camera)
        this.refreshHighlightPresentation()
    }

    hasHighlightPresentation(id: string): boolean {
        return this.highlightPresentation?.hasFocus(id) ?? false
    }

    private refreshHighlightPresentation(): void {
        const grabbed = this.lock ? this.resolveInstance(this.lock.id) : null
        const tour = this.walkthroughFocus
        this.highlightPresentation?.update(this.walkthroughCue ? tour[0] ?? null : this.highlighted,
            this.walkthroughCue ? "preview" : this.highlightMode, this.walkthroughCue ? null : this.hover, grabbed, tour)
    }

    get walkthroughAvailable(): boolean {
        return this.ready && !this.galleryOpen && !this.lock && !this.inspection.activeId && !this.restoring.size
    }

    get walkthroughHighlightIds() { return this.walkthroughFocus.map(part => part.definition.id) }
    get walkthroughCueActive() { return this.walkthroughCue }

    setWalkthroughHighlight(types: readonly string[]): void {
        this.walkthroughCue = types.length > 0 && this.walkthroughAvailable
        this.walkthroughFocus = this.walkthroughCue
            ? this.getAnatomicalInstances().filter(part => part.definition.selectable && types.includes(part.definition.typeId)) : []
        this.refreshHighlightPresentation()
    }

    getAnatomicalInstances(): readonly AnatomicalInstance[] { return this.registry?.all() ?? [] }
    resolveInstance(id: string): AnatomicalInstance | null { return this.registry?.resolve(id) ?? null }
    getBindingIssues(): readonly string[] { return this.registry?.issues.slice() ?? [] }

    get spatialState() {
        return {
            selectedId: this.selectedId, pendingId: this.pendingId, manipulation: this.lock,
            recentInteractions: this.recentInteractions as ReadonlyArray<(typeof this.recentInteractions)[number]>,
            extractedIds: this.extractedAnatomy.getChildrenCount() ? this.getAnatomicalInstances().filter(instance =>
                instance.object.getParent()?.isSame(this.extractedAnatomy)).map(instance => instance.definition.id)
                : [],
        }
    }

    get interaction() {
        return {
            ...this.spatialState,
            hoveredId: this.hover?.definition.id ?? null, highlightedId: this.highlighted?.definition.id ?? null,
            highlightMode: this.highlightMode, recentIds: this.recent.slice(),
            lastExtractedId: this.lastExtractedId, lastManipulatedId: this.lastManipulatedId,
            recentInteractions: this.recentInteractions.slice(),
        }
    }

    get baseScale(): number { return this.defaultPose?.scale.x ?? this.activeSpecimen.getTransform().getLocalScale().x }

    private remember(id: string): void {
        this.recent = [id, ...this.recent.filter(previous => previous !== id)].slice(0, 5)
    }

    private record(action: InteractionAction, instanceId: string | null, source: InteractionSource): void {
        this.recentInteractions.push({ action, instanceId, source })
        if (this.recentInteractions.length > 8) this.recentInteractions.shift()
    }

    select(id: string, source: "manual" | "confirmed" = "manual"): HighlightResult {
        const result = this.highlightInstance(id, source)
        if (!result.ok) return result
        const changed = this.selectedId !== id
        this.selectedId = id
        this.pendingId = null
        this.remember(id)
        this.record("select", id, source === "manual" ? "manual" : "ai")
        this.inspectionRevision++
        if (changed) this.selectionChanged.invoke(id)
        return result
    }

    propose(id: string): HighlightResult {
        const result = this.highlightInstance(id, "proposal")
        if (result.ok) {
            this.pendingId = id
            this.remember(id)
            this.record("propose", id, "ai")
        }
        return result
    }

    clearProposal(): void {
        if (!this.pendingId) return
        this.pendingId = null
        if (this.selectedId) this.highlightInstance(this.selectedId, "confirmed")
        else this.clearHighlight()
    }

    setHovered(id: string | null): void {
        const next = !this.lock && id ? this.resolveInstance(id) : null
        if (this.hover === next) return
        this.hover = next?.definition.selectable ? next : null
        this.refreshHighlightPresentation()
    }

    beginManipulation(id: string, mode: ManipulationMode): boolean {
        if (this.lock || this.restoring.has(id)) return false
        this.inspection.stop()
        this.setHovered(null)
        this.clearProposal()
        this.lock = { id, mode }
        this.refreshHighlightPresentation()
        return true
    }

    endManipulation(id: string, moved = false): void {
        if (this.lock?.id !== id) return
        this.lock = null
        this.refreshHighlightPresentation()
        if (moved) {
            const instanceId = this.resolveInstance(id) ? id : null
            this.lastManipulatedId = instanceId ?? this.lastManipulatedId
            this.record("manipulate", instanceId, "manual")
        }
    }

    isExtracted(id: string): boolean {
        return this.resolveInstance(id)?.object.getParent()?.isSame(this.extractedAnatomy) ?? false
    }

    isAttachedToCell(id: string): boolean {
        let object = this.resolveInstance(id)?.object
        while (object) {
            if (object.isSame(this.extractedAnatomy)) return false
            if (object.isSame(this.activeSpecimen)) return true
            object = object.getParent()
        }
        return false
    }

    extract(id: string, source: InteractionSource = "manual"): boolean {
        const instance = this.resolveInstance(id)
        if (!instance?.definition.extractable || this.restoring.has(id) || (this.lock && this.lock.id !== id)) return false
        if (this.isExtracted(id)) return true
        if (!this.isAttachedToCell(id) || !instance.object.getParent()?.isSame(instance.nativeParent)) return false
        instance.object.setParentPreserveWorldTransform(this.extractedAnatomy)
        if (!this.isExtracted(id)) return false
        this.lastExtractedId = id
        this.record("extract", id, source)
        return true
    }

    stopInspection(id?: string): boolean { return this.inspection.stop(id) }

    inspect(id: string, request: InspectionRequest): { ok: boolean, code?: string, reason?: string } {
        const instance = this.resolveInstance(id)
        if (!instance?.definition.extractable || this.lock || this.galleryOpen || this.restoring.has(id)) {
            return { ok: false, code: "inspection_unavailable", reason: "This assembly is unavailable for independent inspection." }
        }
        const { operation } = request
        if (operation === "stop_rotation" || operation === "adjust_rotation") {
            const applied = this.inspection.activeId === id
                && (operation === "stop_rotation" ? this.inspection.stop(id) : this.inspection.adjust(request))
            return applied ? { ok: true } : { ok: false, code: "no_rotation", reason: "That assembly has no active inspection motion." }
        }
        if (this.inspection.positioning) {
            return { ok: false, code: "inspection_positioning", reason: "The current assembly is still moving into position." }
        }
        const detached = this.isExtracted(id)
        const placing = operation === "guided_inspection" || operation === "extract"
        if (!detached && !placing) {
            return { ok: false, code: "extraction_required", reason: "Detach the assembly before rotating or resizing it independently." }
        }
        if (detached && operation === "extract") {
            return { ok: false, code: "already_extracted", reason: "This assembly is already detached." }
        }
        const parts = this.getAnatomicalInstances().filter(part => part === instance
            || part.object.isDescendantOf(instance.object))
        const transform = instance.object.getTransform()
        const bounds = parts.length === 1 ? anatomyBounds(instance) : this.boundsInSpace(parts, transform)
        const pivot = bounds.min.add(bounds.max).uniformScale(0.5)
        const worldCenter = transform.getWorldTransform().multiplyPoint(pivot)
        const specimenMagnification = this.activeSpecimen.getTransform().getLocalScale().x / this.baseScale
        // The reference scale is the assembly's native pose at 1× specimen magnification.
        const native = this.nativeWorldPose(instance).scale.uniformScale(1 / specimenMagnification)
        const worldScale = transform.getWorldScale()
        const current = Math.abs(worldScale.x / native.x)
        const scaleRequested = operation === "resize" || operation === "guided_inspection"
        const requested = request.magnification ?? (operation === "guided_inspection" ? 1.7 : 1)
        const magnification = scaleRequested
            ? Math.max(0.55, Math.min(2, request.scaleMode === "relative" ? current * requested : requested))
            : current
        const envelope = bounds.max.sub(bounds.min).mult(native).length * 0.5
        if (!Number.isFinite(envelope) || envelope <= 0) {
            return { ok: false, code: "inspection_bounds_unavailable", reason: "The assembly's geometry could not be measured." }
        }
        let plan = { point: worldCenter, magnification }
        if (placing || (scaleRequested && magnification > current)) {
            const toViewer = this.camera.getSceneObject().getTransform().getInvertedWorldTransform()
            const keepouts = this.inspectionKeepouts?.()
            const occupied = keepouts?.required ?? []
            const attached = this.projectAttachedAnatomy(toViewer)
            if (attached) occupied.push(attached)
            for (const part of this.getAnatomicalInstances()) {
                if (!this.isExtracted(part.definition.id) || part === instance) continue
                const projection = projectAnatomy(this.camera, toViewer, part)
                if (projection.bounds) occupied.push(projection.bounds)
            }
            const source = projectAnatomy(this.camera, toViewer, instance).projected
            const reductions = operation === "guided_inspection" ? [1.4, 1, 0.8, 0.65, 0.55]
                : operation === "resize" ? [1.4, 1] : []
            const withCard = keepouts?.unpinnedCard ? [...occupied, keepouts.unpinnedCard] : occupied
            const useCardSpace = operation === "guided_inspection" && !!keepouts?.unpinnedCard
            const findPlacement = (obstacles: ViewRect[], alternatives: readonly number[]) =>
                planInspection(this.camera, obstacles, source, envelope, magnification, alternatives, detached ? worldCenter : undefined)
            const placement = findPlacement(withCard, useCardSpace ? [1.4] : reductions)
                ?? (useCardSpace ? findPlacement(occupied, reductions) : null)
            if (!placement || (!placing && placement.magnification <= current)) {
                return { ok: false, code: "inspection_space_unavailable", reason: "There is not enough clear space in the current view for that inspection." }
            }
            plan = placement
        }
        if (!detached && !this.extract(id, "ai")) {
            return { ok: false, code: "extraction_unavailable", reason: "The assembly could not detach from its native parent." }
        }
        const destinationScale = scaleRequested || plan.magnification !== current
            ? native.uniformScale(plan.magnification) : worldScale
        const localScale = destinationScale.div(this.extractedAnatomy.getTransform().getWorldScale())
        this.select(id, "confirmed")
        this.lastManipulatedId = id
        this.record("manipulate", id, "ai")
        this.inspection.start(instance, request, pivot, plan.point, localScale, plan.magnification, getTime())
        this.inspectionSelectionRevision = this.inspectionRevision
        return { ok: true }
    }

    nativeWorldPose(instance: AnatomicalInstance) {
        const parent = instance.nativeParent.getTransform()
        const { position, rotation, scale } = instance.nativePose
        return {
            position: parent.getWorldTransform().multiplyPoint(position),
            rotation: parent.getWorldRotation().multiply(rotation),
            scale: parent.getWorldScale().mult(scale),
        }
    }

    restore(id: string, animated = true, source: InteractionSource = "manual"): boolean {
        const instance = this.resolveInstance(id)
        if (!instance || !this.isExtracted(id) || this.lock || this.restoring.has(id)) return false
        this.inspection.stop(id)
        if (animated) {
            const transform = instance.object.getTransform()
            this.restoring.set(id, {
                instance, position: transform.getWorldPosition(), rotation: transform.getWorldRotation(),
                scale: transform.getWorldScale(), started: getTime(), source,
            })
        } else {
            this.finishRestoration(instance, source)
        }
        if (this.locatorTargetId === id) this.locatorTargetId = null
        return true
    }

    restorationState(id: string): "restoring" | "restored" | "unavailable" {
        if (this.restoring.has(id)) return "restoring"
        const instance = this.resolveInstance(id)
        if (!instance?.object.getParent()?.isSame(instance.nativeParent) || !this.isAttachedToCell(id)) return "unavailable"
        const actual = readLocalPose(instance.object.getTransform())
        const expected = instance.nativePose
        const rotationError = Math.min(
            Math.hypot(actual.rotation.x - expected.rotation.x, actual.rotation.y - expected.rotation.y,
                actual.rotation.z - expected.rotation.z, actual.rotation.w - expected.rotation.w),
            Math.hypot(actual.rotation.x + expected.rotation.x, actual.rotation.y + expected.rotation.y,
                actual.rotation.z + expected.rotation.z, actual.rotation.w + expected.rotation.w),
        )
        return actual.position.distance(expected.position) < 0.001 && actual.scale.distance(expected.scale) < 0.001
            && rotationError < 0.001 ? "restored" : "unavailable"
    }

    private finishRestoration(instance: AnatomicalInstance, source: InteractionSource): void {
        instance.object.setParent(instance.nativeParent)
        const pose = instance.nativePose
        const transform = instance.object.getTransform()
        transform.setLocalPosition(pose.position)
        transform.setLocalRotation(pose.rotation)
        transform.setLocalScale(pose.scale)
        if (this.selectedId === instance.definition.id) this.clearHighlight()
        this.record("restore", instance.definition.id, source)
    }

    private updateRestoration(now: number): void {
        for (const [id, restoration] of this.restoring) {
            const amount = Math.min(1, (now - restoration.started) / 0.28)
            const t = 1 - Math.pow(1 - amount, 3)
            const target = this.nativeWorldPose(restoration.instance)
            const transform = restoration.instance.object.getTransform()
            transform.setWorldPosition(vec3.lerp(restoration.position, target.position, t))
            transform.setWorldRotation(quat.slerp(restoration.rotation, target.rotation, t))
            transform.setWorldScale(vec3.lerp(restoration.scale, target.scale, t))
            if (amount === 1) {
                this.finishRestoration(restoration.instance, restoration.source)
                this.restoring.delete(id)
            }
        }
    }

    resetPose(source: InteractionSource = "manual"): boolean {
        if (this.lock || !this.defaultPose) return false
        const transform = this.activeSpecimen.getTransform()
        transform.setLocalPosition(this.defaultPose.position)
        transform.setLocalRotation(this.defaultPose.rotation)
        transform.setLocalScale(this.defaultPose.scale)
        this.record("reset", null, source)
        return true
    }

    locate(id: string | null, source: InteractionSource = "manual"): boolean {
        if (id && (!this.isExtracted(id) || this.restoring.has(id))) return false
        this.locatorTargetId = id
        if (id) this.record("locate", id, source)
        return true
    }

    highlightInstance(id: string, mode: HighlightMode = "preview"): HighlightResult {
        const instance = this.resolveInstance(id)
        if (!instance) return { ok: false, reason: "Unknown or unavailable anatomical instance." }
        if (!instance.definition.selectable) return { ok: false, reason: "This anatomical instance cannot be selected." }
        if (!this.highlightPresentation) return { ok: false, reason: "The anatomy highlight is still initializing." }
        if (this.highlighted === instance && this.highlightMode === mode) return { ok: true, highlightedInstanceId: id }

        this.highlighted = instance
        this.highlightMode = mode
        this.refreshHighlightPresentation()
        return { ok: true, highlightedInstanceId: id }
    }

    clearHighlight(source?: InteractionSource): HighlightResult {
        const clearedId = this.highlighted?.definition.id ?? null
        this.highlighted = null
        this.highlightMode = null
        this.pendingId = null
        if (this.selectedId !== null) {
            this.selectedId = null
            this.selectionChanged.invoke(null)
        }
        this.refreshHighlightPresentation()
        if (source) this.record("clear", clearedId, source)
        return { ok: true, highlightedInstanceId: null }
    }

    getSceneContext() {
        if (!this.ready) return null
        const head = this.camera.getSceneObject().getTransform()
        const toViewer = head.getInvertedWorldTransform()
        const specimen = this.activeSpecimen.getTransform()
        return {
            specimenId: this.specimen.id, specimenName: this.specimen.name,
            specimenClassification: this.specimen.classification,
            highlightedInstanceId: this.highlighted?.definition.id ?? null,
            selectedInstanceId: this.selectedId, hoveredInstanceId: this.hover?.definition.id ?? null,
            pendingInstanceId: this.pendingId, manipulation: this.lock,
            specimenPositionCm: coordinates(specimen.getWorldPosition()),
            specimenRotation: orientation(specimen.getWorldRotation()),
            specimenScale: coordinates(specimen.getWorldScale()),
            cameraPositionCm: coordinates(head.getWorldPosition()),
            cameraRotation: orientation(head.getWorldRotation()),
            instances: this.registry.all().map(instance => {
                const { definition, object, nativeParent } = instance
                const transform = object.getTransform()
                const worldPosition = transform.getWorldPosition()
                const relative = toViewer.multiplyPoint(worldPosition)
                const projected = projectAnatomy(this.camera, toViewer, instance)
                return {
                    id: definition.id, typeId: definition.typeId, name: definition.name, parentId: definition.parentId,
                    visualColor: definition.visualColor, selectable: definition.selectable, extractable: definition.extractable,
                    atNativeParent: object.getParent()?.isSame(nativeParent) ?? false,
                    attached: this.isAttachedToCell(definition.id), extractedRoot: this.isExtracted(definition.id),
                    worldPositionCm: coordinates(worldPosition),
                    viewerPositionCm: { right: relative.x, up: relative.y, forward: -relative.z },
                    worldRotation: orientation(transform.getWorldRotation()), worldScale: coordinates(transform.getWorldScale()),
                    boundsCenterWorldCm: coordinates(projected.world),
                    boundsCenterViewerCm: { right: projected.viewer.x, up: projected.viewer.y, forward: -projected.viewer.z },
                    projectedCenter: projected.projected ? { x: projected.projected.x, y: projected.projected.y } : null,
                    projectedBounds: projected.bounds, centerInFrame: projected.centerInFrame, intersectsFrame: projected.intersectsFrame,
                }
            }),
        }
    }
}
