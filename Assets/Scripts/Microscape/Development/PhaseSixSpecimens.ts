import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import { readLocalPose } from "../AnatomicalRegistry"
import { anatomyBounds, coordinates } from "../AnatomyGeometry"
import { overlapArea } from "../AdaptiveCardLayout"
import { animalCell, plantCell } from "../SpecimenCatalog"
import { SpecimenGallery } from "../SpecimenGallery"
import { SpatialInteraction } from "../SpatialInteraction"
import { VoiceCompanion } from "../Voice/VoiceCompanion"
import { VoiceTools } from "../Voice/VoiceTools"
import { getWorkspace } from "./PhaseOneSceneReady"

function assert(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message)
}

@component
export class PhaseSixSpecimens extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const gallery = findSceneObjectByName("Specimen Gallery")?.getComponent(SpecimenGallery.getTypeName())
        const spatial = findSceneObjectByName("Spatial Controls")?.getComponent(SpatialInteraction.getTypeName())
        assert(gallery && spatial, "The specimen gallery or spatial controls did not initialize.")
        assert(gallery.availableSpecimens[0]?.id === animalCell.id && gallery.availableSpecimens[1]?.id === plantCell.id,
            "The animal and plant must remain the first two development gallery entries.")

        const view = config?.get("view") ?? "regression"
        if (["stability", "stability-baseline", "stability-matched", "endurance", "frame-budget"].includes(view)) {
            await this.exerciseRuntime(workspace, gallery, view)
            return
        }
        if (view === "lifecycle") {
            await this.checkLifecycle(workspace, gallery)
            return
        }
        if (view === "performance-animal") { await this.measure("animal-cell"); return }
        const animalTools = new VoiceTools(workspace, () => true)
        const animal = workspace.resolveInstance("mitochondrion_01")!
        const before = animal.object.getTransform()
        if (view === "regression") {
            assert(workspace.extract(animal.definition.id), "Could not prepare the animal round-trip state.")
            before.setWorldPosition(before.getWorldPosition().add(new vec3(6, 0, 0)))
        }
        const animalWorld = before.getWorldPosition()
        const open = (id: string) => {
            gallery.openGallery()
            assert(gallery.selectGalleryEntry(id), `No gallery entry for ${id}.`)
            gallery.enterWorkspace(false)
            assert(workspace.activeDefinition.id === id && !gallery.galleryVisible, `Could not open ${id}.`)
        }
        if (view === "gallery") {
            gallery.openGallery()
            assert(gallery.selectGalleryEntry(plantCell.id), "Could not show the plant gallery page.")
            await sleep(850)
            return
        }
        open(plantCell.id)
        const plantTools = new VoiceTools(workspace, () => true)
        const instances = workspace.getAnatomicalInstances()
        assert(instances.length === 16 && instances.filter(node => node.definition.selectable).length === 15
            && instances.filter(node => node.definition.extractable).length === 10 && !workspace.getBindingIssues().length,
        "The plant binding, selection or extraction inventory does not match the catalog.")
        assert(instances.every(node => node.definition.id.startsWith("plant_")), "A plant binding lacks its specimen namespace.")
        assert(workspace.resolveInstance("plant_nucleolus")!.object.getParent()!
            .isSame(workspace.resolveInstance("plant_nucleus")!.object), "The nucleolus is detached from its nucleus.")
        assert(workspace.resolveInstance("plant_ribosomes")!.object.getParent()!
            .isSame(workspace.resolveInstance("plant_er")!.object), "The ribosome group is detached from the ER.")
        const wall = workspace.activeBoundary!
        const box = anatomyBounds(wall)
        const pose = wall.object.getTransform()
        const width = pose.getWorldTransform().multiplyPoint(new vec3(box.max.x, 0, 0))
            .distance(pose.getWorldTransform().multiplyPoint(new vec3(box.min.x, 0, 0)))
        assert(Math.abs(width - plantCell.displayWidthCm) < 0.06, "Native plant width differs from catalog width.")
        console.log("[MICROSCAPE Phase 6] " + JSON.stringify({ view, widthCm: width, instances: instances.length,
            materials: instances.map(node => [node.definition.id, node.surfaces.flatMap(surface => surface.materials.map(mat => mat.name))]) }))
        if (view === "plant") return
        if (view === "performance-plant") { await this.measure("plant-cell"); return }

        const chloroplast = "plant_chloroplast_01"
        const secondId = "plant_chloroplast_02"
        assert(workspace.select(chloroplast).ok, "Could not select the first chloroplast.")
        await sleep(430)
        assert(spatial.feedback.cardVisible && spatial.feedback.cardText === "Chloroplast", "The plant fact card did not appear.")
        if (view === "text-invalidation") {
            const initial = spatial.textWrites
            for (let index = 0; index < 8; index++) {
                workspace.select(chloroplast)
                await nextFrame()
            }
            assert(spatial.textWrites.card === initial.card, "Identical anatomy selection rewrote visible text.")
            const scale = workspace.activeSpecimen.getTransform()
            scale.setLocalScale(vec3.one().uniformScale(workspace.baseScale * 1.004))
            await nextFrame()
            await nextFrame()
            assert(spatial.textWrites.magnification === initial.magnification, "Sub-centesimal scale rewrote the readout.")
            scale.setLocalScale(vec3.one().uniformScale(workspace.baseScale * 1.21))
            await nextFrame()
            await nextFrame()
            assert(spatial.textWrites.magnification === initial.magnification + 1, "Changed magnification did not update once.")
            console.log("[MICROSCAPE Text Writes] " + JSON.stringify({ initial, after: spatial.textWrites }))
            return
        }
        if (view === "card") return
        assert(plantTools.execute("get_scene_context", {}).specimenId === plantCell.id, "Voice tools reported an inactive specimen.")
        assert(plantTools.execute("get_anatomy_info", { instance_id: chloroplast }).anatomyTypeId === "chloroplast",
            "The voice fact tool did not use plant metadata.")
        assert(!plantTools.execute("get_anatomy_info", { instance_id: "mitochondrion_01" }).ok
            && !plantTools.execute("get_anatomy_info", { anatomy_type_id: "centriole" }).ok
            && animalTools.execute("get_scene_context", {}).code === "stale_specimen",
            "A tool accepted an inactive target or obsolete session.")
        assert(!workspace.extract("plant_wall") && !workspace.extract("plant_nucleolus"), "A contextual structure could detach.")
        assert(workspace.extract(chloroplast) && workspace.extract(secondId), "Independent chloroplast extraction failed.")
        const part = workspace.resolveInstance(chloroplast)!
        const partTransform = part.object.getTransform()
        const head = workspace.camera.getSceneObject().getTransform().getWorldTransform()
        partTransform.setWorldPosition(head.multiplyPoint(new vec3(-24, -6, -86)))
        const second = workspace.resolveInstance(secondId)!
        const secondTransform = second.object.getTransform()
        secondTransform.setWorldPosition(head.multiplyPoint(new vec3(26, -13, -90)))
        const savedSecond = readLocalPose(secondTransform)
        const detachedWorld = secondTransform.getWorldPosition()
        await sleep(380)
        if (view === "layout") {
            workspace.activeSpecimen.getTransform().setLocalScale(vec3.one().uniformScale(workspace.baseScale * 1.5))
            await sleep(1100)
            const layout = spatial.controlBounds
            assert(layout?.core && layout.core.bottom < 0.99, "Protected magnification controls are clipped.")
            assert(layout.restoreAvailable, "Restoration recovery was not visible.")
            if (layout.dock) {
                assert(overlapArea(layout.dock, layout.core) < 0.0001, "Inspection dock covers the manipulation region.")
                assert(!layout.specimen || overlapArea(layout.dock, layout.specimen) < 0.0001, "Inspection dock covers the specimen.")
            }
            console.log("[MICROSCAPE Control Bounds] " + JSON.stringify(layout))
            return
        }
        if (view === "extracted") return
        const cell = workspace.activeSpecimen.getTransform()
        cell.setLocalPosition(new vec3(2, 1, -1))
        cell.setLocalScale(vec3.one().uniformScale(workspace.baseScale * 1.13))
        cell.setLocalRotation(quat.fromEulerAngles(1.12, .16, .11))
        assert(workspace.restore(chloroplast), "The chloroplast did not start returning.")
        await sleep(460)
        const restored = readLocalPose(partTransform)
        assert(part.object.getParent()!.isSame(part.nativeParent)
            && restored.position.distance(part.nativePose.position) < 0.002
            && Math.abs(restored.rotation.dot(part.nativePose.rotation)) > 0.99999
            && restored.scale.distance(part.nativePose.scale) < 0.002, "The chloroplast did not restore its exact native local pose.")
        assert(secondTransform.getWorldPosition().distance(detachedWorld) < 0.003, "Restoring one chloroplast moved the other.")
        if (view === "restored") return
        if (view === "locked") {
            workspace.setWorkspaceLocked(true)
            await sleep(900)
            assert(workspace.workspaceLocked, "Workspace Lock did not activate for the plant.")
            return
        }
        const cellPose = readLocalPose(cell)
        open(animalCell.id)
        assert(workspace.isExtracted("mitochondrion_01") && before.getWorldPosition().distance(animalWorld) < 0.003,
            "The animal-cell extraction was lost on returning.")
        assert(!workspace.resolveInstance(chloroplast) && !second.object.getParent()!.enabled,
            "Inactive plant geometry or references remain active.")
        open(plantCell.id)
        assert(workspace.resolveInstance(chloroplast)!.object.isSame(part.object), "Switching duplicated the plant model.")
        assert(workspace.isExtracted(secondId) && readLocalPose(secondTransform).position.distance(savedSecond.position) < 0.003,
            "The plant's detached pose was lost on returning.")
        assert(readLocalPose(cell).scale.distance(cellPose.scale) < 0.001, "The plant's magnification was lost on returning.")
        workspace.setWorkspaceLocked(true)
        workspace.recenterWorkspace()
        await sleep(500)
        assert(workspace.workspaceLocked, "Recenter left Workspace Lock inactive.")
        workspace.setWorkspaceLocked(false)
        assert(!workspace.workspaceLocked, "Unlock Here did not leave World Anchored mode active.")
        console.log("[MICROSCAPE Phase 6] Restored native plant pose " + JSON.stringify(coordinates(restored.position)))
    }

    private async checkLifecycle(workspace: ReturnType<typeof getWorkspace>, gallery: SpecimenGallery): Promise<void> {
        const open = (id: string) => {
            gallery.openGallery()
            assert(gallery.selectGalleryEntry(id), "Lifecycle test could not select the specimen.")
            gallery.enterWorkspace(false)
            assert(workspace.activeDefinition.id === id, "Lifecycle switch did not settle.")
        }
        const id = "plant_chloroplast_01"
        open(plantCell.id)
        const original = workspace.resolveInstance(id)!
        assert(workspace.extract(id), "Lifecycle test could not detach a chloroplast.")
        const part = original.object.getTransform()
        part.setWorldPosition(part.getWorldPosition().add(new vec3(9, 5, 2)))
        part.setWorldRotation(quat.fromEulerAngles(0.12, 0.34, 0.27))
        part.setWorldScale(part.getWorldScale().uniformScale(1.13))
        const pose = { position: part.getWorldPosition(), rotation: part.getWorldRotation(), scale: part.getWorldScale() }
        const hero = workspace.activeSpecimen.getTransform()
        hero.setLocalPosition(new vec3(4, 1, -2))
        const heroPose = readLocalPose(hero)
        assert(!workspace.evictInactiveImportedSpecimen(plantCell.id), "Eviction accepted the active specimen.")
        for (let cycle = 0; cycle < 3; cycle++) {
            open(animalCell.id)
            assert(!workspace.resolveInstance(id), "Inactive plant instance could still be resolved.")
            const before = Date.now()
            assert(workspace.evictInactiveImportedSpecimen(plantCell.id) && workspace.retainedSpecimenCount === 1,
                "Eviction did not leave only the authored specimen.")
            await nextFrame()
            assert(isNull(original.object), "The original detached object survived eviction.")
            const start = Date.now()
            open(plantCell.id)
            const elapsed = Date.now() - start
            const next = workspace.resolveInstance(id)!
            const transform = next.object.getTransform()
            assert(workspace.isExtracted(id) && transform.getWorldPosition().distance(pose.position) < 0.003
                && Math.abs(transform.getWorldRotation().dot(pose.rotation)) > 0.99999
                && transform.getWorldScale().distance(pose.scale) < 0.003, "The detached world pose did not survive recreation.")
            assert(hero.getLocalPosition().distance(heroPose.position) < 0.001 && workspace.retainedSpecimenCount <= 2,
                "Hero pose or cache size did not survive recreation.")
            assert(next.object.getChildrenCount() > 0, "Recreated anatomy had no picking target.")
            console.log("[MICROSCAPE Lifecycle] " + JSON.stringify({ cycle: cycle + 1,
                evictionAndFrameMs: start - before, activationMs: elapsed, retainedHeroes: workspace.retainedSpecimenCount }))
        }
        assert(workspace.restore(id, false) && workspace.restorationState(id) === "restored", "Recreated part could not be restored.")
    }

    private async exerciseRuntime(workspace: ReturnType<typeof getWorkspace>, gallery: SpecimenGallery, view: string): Promise<void> {
        const navigation = findSceneObjectByName("Gallery Return")!.getTransform()
        const cell = workspace.activeSpecimen.getTransform()
        const voice = findSceneObjectByName("Voice Feasibility")?.getComponent(VoiceCompanion.getTypeName())
        const subtitles = voice?.subtitles
        const samples: Record<string, number[]> = {}
        const profiling = view === "frame-budget"
        const switches: { id: string, wallMs: number, presentedFrameMs: number }[] = []
        const mark = (event: string) => {
            if (profiling) console.log("[MICROSCAPE Frame] " + JSON.stringify({ event, lensTime: getTime(), wallTimeMs: Date.now() }))
        }
        const frame = async (state: string) => {
            await nextFrame()
            const intervals = samples[state] ??= []
            intervals.push(getDeltaTime() * 1000)
        }
        const sample = async (state: string, frames: number) => {
            for (let i = 0; i < frames; i++) await frame(state)
        }
        const open = (id: string) => {
            const start = Date.now()
            gallery.openGallery()
            assert(gallery.selectGalleryEntry(id), "Gallery entry unavailable.")
            gallery.enterWorkspace(false)
            assert(workspace.activeDefinition.id === id && !gallery.galleryVisible, "Gallery did not switch.")
            if (profiling) switches.push({ id, wallMs: Date.now() - start, presentedFrameMs: 0 })
        }
        const resourceCount = () => {
            const count = { objects: 0, enabled: 0, renderers: 0, interactables: 0 }
            const visit = (object: SceneObject, active: boolean) => {
                count.objects++
                const visible = active && object.enabled
                if (visible) {
                    count.enabled++
                    count.renderers += object.getComponents("Component.RenderMeshVisual").filter(item => item.enabled).length
                    if (object.getComponent(Interactable.getTypeName())?.enabled) count.interactables++
                }
                for (let i = 0; i < object.getChildrenCount(); i++) visit(object.getChild(i), visible)
            }
            visit(workspace.getSceneObject(), true)
            return count
        }
        gallery.openGallery()
        await sample("idleGallery", 55)
        open(animalCell.id)
        await sample("idleAnimal", 65)
        for (const id of ["mitochondrion_01", "mitochondrion_02", "nucleus"]) {
            workspace.setHovered(id)
            await sample("hover", 18)
            workspace.select(id)
            await sample("cardOpen", 20)
            workspace.clearHighlight("manual")
        }
        const target = workspace.resolveInstance("mitochondrion_01")!
        const part = target.object.getTransform()
        const body = workspace.camera.getSceneObject().getTransform()
        const cellHome = readLocalPose(cell)
        let subtitleTurn = 0
        const showSubtitles = () => subtitles?.receive({ session: 0, turn: ++subtitleTurn, role: "assistant",
            text: "Preview fixture: This mitochondrion helps the cell make ATP." }, getTime())
        showSubtitles()
        await sample("subtitlesVisible", 55)
        if (profiling) {
            assert(subtitles?.visible, "Subtitles must be rendered in the matched test.")
            const pose = body.getWorldRotation()
            console.log("[MICROSCAPE Camera] " + JSON.stringify({ position: coordinates(body.getWorldPosition()),
                rotation: { x: pose.x, y: pose.y, z: pose.z, w: pose.w }, aspect: workspace.camera.aspect,
                scale: cell.getLocalScale().x / workspace.baseScale, subtitlesVisible: subtitles.visible }))
        }
        const before = resourceCount()
        let navigationDuringMoveCm = 0
        let motionWithFixedInputsCm = 0
        const started = getTime()
        let cycles = 0
        let warmResources: ReturnType<typeof resourceCount> | null = null
        do {
            const id = target.definition.id
            workspace.select(id)
            mark("grab-start")
            assert(workspace.beginManipulation(id, "anatomy"), "Could not begin stress grab.")
            await sample("grabbing", 4)
            mark("extract")
            assert(workspace.extract(id), "Could not extract stress target.")
            await frame("extractionThreshold")
            const native = part.getWorldPosition()
            for (let i = 0; i < 10; i++) {
                part.setWorldPosition(native.add(body.right.uniformScale(-1.75 * (i + 1))).add(body.up.uniformScale(i * 1.5)))
                await frame("dragExtracted")
            }
            workspace.endManipulation(id, true)
            mark("release")
            await sample("detachedReleased", 12)
            assert(workspace.restore(id), "Could not start stress restoration.")
            mark("restoration")
            await sample("explicitRestore", 16)
            assert(workspace.restorationState(id) === "restored", "Stress target failed exact native restoration.")
            assert(workspace.resolveInstance(id)?.object.isSame(target.object), "Stress cycle duplicated anatomy.")
            cycles++
            if (cycles % 5 === 0) {
                workspace.setWorkspaceLocked(true)
                workspace.recenterWorkspace()
                await sample("workspaceLockAndRecenter", 22)
                if (view === "endurance") {
                    showSubtitles()
                    assert(workspace.extract(id) && workspace.extract("mitochondrion_02"), "Combined stress could not detach two parts.")
                    workspace.select(id)
                    part.setWorldPosition(part.getWorldPosition().add(body.right.uniformScale(-18)))
                    part.setWorldRotation(quat.fromEulerAngles(0.1, 0.3, 0))
                    part.setWorldScale(part.getWorldScale().uniformScale(1.15))
                    await sample("lockedWithTwoDetachedAndSubtitles", 20)
                    assert(subtitles?.visible, "Subtitles did not render during combined stress.")
                    assert(workspace.restore(id, false) && workspace.restore("mitochondrion_02", false),
                        "Combined stress failed to restore detached anatomy.")
                }
                workspace.setWorkspaceLocked(false)
                await sample("workspaceUnlocked", 12)
                const startNav = navigation.getLocalPosition()
                for (let i = 1; i <= 12; i++) {
                    cell.setLocalPosition(cellHome.position.add(new vec3(i * 0.36, 0, 0)))
                    await frame("moveSpecimen")
                    navigationDuringMoveCm = Math.max(navigationDuringMoveCm, navigation.getLocalPosition().distance(startNav))
                }
                cell.setLocalPosition(cellHome.position)
                cell.setLocalScale(cellHome.scale.uniformScale(1.3))
                await sample("magnified", 12)
                cell.setLocalScale(cellHome.scale)
                mark("gallery-to-plant")
                open(plantCell.id)
                await sample("switchToPlant", 20)
                if (profiling) switches[switches.length - 1].presentedFrameMs = samples.switchToPlant[samples.switchToPlant.length - 20]
                assert(!workspace.resolveInstance(id), "Inactive animal anatomy remained addressable.")
                open(animalCell.id)
                await sample("switchToAnimal", 30)
                if (profiling) switches[switches.length - 1].presentedFrameMs = samples.switchToAnimal[samples.switchToAnimal.length - 30]
                assert(workspace.resolveInstance(id)?.object.isSame(target.object), "Specimen switch recreated existing anatomy.")
                await sample("layoutSettling", 25)
                const settled = navigation.getLocalPosition()
                for (let i = 0; i < 15; i++) {
                    await frame("settledNavigation")
                    motionWithFixedInputsCm = Math.max(motionWithFixedInputsCm, navigation.getLocalPosition().distance(settled))
                }
                const resourceSample = resourceCount()
                warmResources ??= resourceSample
                assert(resourceSample.objects === warmResources.objects, "Repeated extraction or switching grew the workspace hierarchy.")
                console.log("[MICROSCAPE Stability] " + JSON.stringify({ view, milestone: cycles, resources: resourceSample }))
            }
        } while (cycles < (view === "stability-baseline" || view === "stability-matched" ? 5 : 20)
            || (view === "endurance" && getTime() - started < 600))
        subtitles?.clear()
        await sample("returnedIdle", 50)
        const elapsedSeconds = getTime() - started
        const timing = Object.fromEntries(Object.entries(samples).map(([state, values]) => {
            const sorted = values.slice().sort((a, b) => a - b)
            const percentile = (p: number) => sorted[Math.ceil(sorted.length * p) - 1]
            return [state, { samples: sorted.length, medianMs: percentile(0.5), p95Ms: percentile(0.95),
                p99Ms: percentile(0.99), maxMs: sorted[sorted.length - 1],
                over33: values.filter(value => value > 33.3).length, over50: values.filter(value => value > 50).length,
                over100: values.filter(value => value > 100).length }]
        }))
        console.log("[MICROSCAPE Stability] " + JSON.stringify({
            view, cycles, elapsedSeconds, timing, before, warmResources, after: resourceCount(), navigationDuringMoveCm, motionWithFixedInputsCm, switches,
        }))
        assert(!workspace.interaction.manipulation && !workspace.interaction.extractedIds.length, "Stress left manipulation state active.")
        if (view !== "stability-baseline") {
            assert(navigationDuringMoveCm < 1.25 && motionWithFixedInputsCm < 0.20, "Workspace navigation failed to converge.")
        }
    }

    private async measure(specimen: string): Promise<void> {
        const frames: number[] = []
        for (let index = 0; index < 135; index++) {
            await nextFrame()
            if (index >= 15) frames.push(getDeltaTime() * 1000)
        }
        frames.sort((a, b) => a - b)
        console.log("[MICROSCAPE Phase 6 timing] " + JSON.stringify({ specimen, samples: frames.length,
            medianMs: frames[59], p95Ms: frames[113], maxMs: frames[119] }))
    }
}
