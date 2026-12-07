import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { overlapArea } from "../AdaptiveCardLayout"
import { projectAnatomy } from "../AnatomyGeometry"
import { LocalPose, readLocalPose } from "../AnatomicalRegistry"
import { animalCell, specimenCatalog } from "../SpecimenCatalog"
import { SpecimenGallery } from "../SpecimenGallery"
import { SpatialInteraction } from "../SpatialInteraction"
import { knowledgeFor } from "../Voice/BiologyKnowledge"
import { VoiceTools } from "../Voice/VoiceTools"

const expectedInventory: Record<string, readonly [number, number, number]> = {
    "animal-cell": [15, 14, 9], "plant-cell": [16, 15, 10], cyanobacterium: [6, 5, 2], neuron: [8, 8, 1],
    neutrophil: [5, 4, 3], "red-blood-cell": [2, 1, 0], "sperm-cell": [4, 4, 2],
}

function check(value: unknown, description: string): asserts value {
    if (!value) throw new Error(description)
}

function worldPose(transform: Transform): LocalPose {
    return { position: transform.getWorldPosition(), rotation: transform.getWorldRotation(), scale: transform.getWorldScale() }
}

function samePose(current: LocalPose, saved: LocalPose): boolean {
    return current.position.distance(saved.position) < 0.005 && current.scale.distance(saved.scale) < 0.005
        && Math.abs(current.rotation.dot(saved.rotation)) > 0.99998
}

function resources(parent: SceneObject) {
    const count = { objects: 0, renderers: 0, colliders: 0, interactables: 0, pickTargets: 0 }
    const pending = [parent]
    while (pending.length) {
        const object = pending.pop()!
        count.objects++
        if (object.isEnabledInHierarchy) {
            count.renderers += object.getComponents("Component.RenderMeshVisual").filter(item => item.enabled).length
            count.colliders += object.getComponents("Physics.ColliderComponent").filter(item => item.enabled).length
            if (object.getComponent(Interactable.getTypeName())?.enabled) {
                count.interactables++
                if (object.name.startsWith("Pick ")) count.pickTargets++
            }
        }
        for (let i = 0; i < object.getChildrenCount(); i++) pending.push(object.getChild(i))
    }
    return count
}

@component
export class PhaseSixCollection extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        await nextFrame()
        const gallery = findSceneObjectByName("Specimen Gallery")?.getComponent(SpecimenGallery.getTypeName())
        const spatial = findSceneObjectByName("Spatial Controls")?.getComponent(SpatialInteraction.getTypeName())
        check(gallery && spatial, "The shared gallery and spatial controls must be ready.")
        const workspace = gallery.workspace
        const entries = gallery.availableSpecimens
        check(entries.length === 7 && entries.every((entry, index) => entry.id === specimenCatalog[index].id),
            "The native development gallery did not publish all seven correctly ordered entries.")
        const view = config?.get("view") ?? "roundtrip"

        const visit = async (id: string, step?: -1 | 1) => {
            const start = Date.now()
            gallery.openGallery()
            check(step ? gallery.stepGallery(step) : gallery.selectGalleryEntry(id), "Gallery control did not navigate.")
            check(gallery.galleryEntry.id === id && gallery.retainedMiniatureCount <= 2, "Wrong gallery page or miniature cache overflow.")
            const actualMiniatures = findSceneObjectByName("Animal cell miniature")
            check(actualMiniatures && actualMiniatures.getChildrenCount() <= 2, "Miniature host retained excess native instances.")
            if (view === "gallery") return null
            gallery.enterWorkspace(false)
            check(workspace.activeDefinition.id === id && workspace.retainedSpecimenCount <= 2, "Hero activation or cache limit failed.")
            const activationMs = Date.now() - start
            await nextFrame()
            check(!workspace.getBindingIssues().length, "Native anatomy binding failed.")
            const scene = workspace.getSceneContext()!
            check(scene.specimenId === id && scene.instances.length === workspace.activeDefinition.anatomy.length,
                "AI scene context did not match the active model.")
            const parts = workspace.getAnatomicalInstances()
            const selectable = parts.filter(part => part.definition.selectable)
            const extractable = parts.filter(part => part.definition.extractable)
            const [registeredCount, selectableCount, extractableCount] = expectedInventory[id]
            check(parts.length === registeredCount && selectable.length === selectableCount && extractable.length === extractableCount,
                "The native selection or extraction inventory changed for " + id)
            const count = resources(workspace.getSceneObject())
            check(count.pickTargets === selectable.length, "An inactive or duplicated anatomy collider remained enabled.")
            const heroResources = resources(workspace.activeSpecimen)
            const detachedResources = resources(workspace.extractedAnatomy)
            const nativeRenderers = heroResources.renderers + detachedResources.renderers
            const nativeColliders = heroResources.colliders + detachedResources.colliders
            check(nativeRenderers === parts.reduce((total, part) => total + part.surfaces.length, 0),
                "Inactive specimen renderers appeared in the workspace: " + id)
            const voice = new VoiceTools(workspace, () => true)
            check(voice.execute("get_scene_context", { detail: "geometry" }).specimenId === id, "AI context did not identify the active specimen.")
            for (const typeId of new Set(parts.map(part => part.definition.typeId))) {
                check(knowledgeFor(typeId, id)?.role && voice.execute("get_anatomy_info", { anatomy_type_id: typeId }).ok,
                    "Specimen knowledge binding failed for " + typeId + " in " + id)
            }
            if (!extractable.length) check(!voice.execute("restore_instance", {
                instance_id: selectable[0].definition.id, explicit_request: "yes",
            }).ok, "AI exposed restoration for an anatomy with no extraction.")
            const timings: number[] = []
            for (let frame = 0; frame < 16; frame++) {
                await nextFrame()
                timings.push(getDeltaTime() * 1000)
            }
            timings.sort((a, b) => a - b)
            console.log("[MICROSCAPE Collection] " + JSON.stringify({ id, activationMs, sampleCount: timings.length,
                medianMs: timings[7], maxMs: timings[15], retainedHeroes: workspace.retainedSpecimenCount,
                retainedMiniatures: gallery.retainedMiniatureCount, count, nativeRenderers, nativeColliders,
                registered: registeredCount, selectable: selectable.length, extractable: extractable.length }))
            if (view === "roundtrip") {
                const selected = selectable[0].definition
                check(workspace.select(selected.id).ok, "The specimen could not select a permitted instance.")
                await nextFrame()
                await nextFrame()
                if (!spatial.feedback.cardVisible || spatial.feedback.cardText !== selected.name) {
                    const projection = projectAnatomy(workspace.camera,
                        workspace.camera.getSceneObject().getTransform().getInvertedWorldTransform(), selectable[0])
                    throw new Error("The local card did not follow " + selected.id + ": " + JSON.stringify({
                        feedback: spatial.feedback, projected: projection.projected && { x: projection.projected.x, y: projection.projected.y },
                        bounds: projection.bounds,
                        detached: workspace.isExtracted(selected.id),
                    }))
                }
                const contextual = voice.execute("get_anatomy_info", {}, "What does this do?")
                check(contextual.ok && contextual.instanceId === selected.id, "The voice tool missed the current manual selection.")
                workspace.clearHighlight()
            }
            return { count, parts, nativeRenderers, nativeColliders, activationMs }
        }

        if (view === "warm") {
            for (const entry of entries.slice(1)) {
                const cold = await visit(entry.id)
                check(cold, "Cold import did not open.")
                await visit(animalCell.id)
                const warm = await visit(entry.id)
                check(warm?.parts[0].object.isSame(cold.parts[0].object), "Warm return rebuilt the last imported hero.")
                console.log("[MICROSCAPE Collection Warm] " + JSON.stringify({ id: entry.id,
                    coldActivationMs: cold.activationMs, warmActivationMs: warm.activationMs }))
            }
            return
        }

        if (view !== "roundtrip") {
            const id = config?.get("specimen") ?? animalCell.id
            const active = await visit(id)
            if (active && view === "card") {
                const entry = active.parts.find(part => part.definition.extractable)
                    ?? active.parts.find(part => part.definition.selectable)!
                check(workspace.select(entry.definition.id).ok, "Could not select the sample structure.")
            }
            await sleep(570)
            if (active) {
                const layout = spatial.controlBounds
                check(!!layout?.core, "Primary controls must project in the workspace.")
                console.log("[MICROSCAPE Collection Layout] " + JSON.stringify({ id, layout }))
                if (view === "hero") {
                    check(layout.voice && layout.specimen, "The compact workspace did not project.")
                    check(layout.grips.length === 2 && layout.grips.every(grip => overlapArea(grip, layout.specimen!) < 0.0005),
                        "A whole-specimen grip overlaps anatomy at its default pose.")
                }
            }
            return
        }

        const saved = new Map<string, { hero: LocalPose, detached: { id: string, pose: LocalPose } | null,
            pickTargets: number, nativeRenderers: number, nativeColliders: number }>()
        const retired = new Map<string, SceneObject>()
        const evicted: string[] = []
        const changed: string[] = []
        const removeEviction = workspace.onSpecimenEvicted.add(id => evicted.push(id))
        const removeChange = workspace.onSpecimenChanged.add(id => changed.push(id))
        const hero = workspace.activeSpecimen.getTransform()
        try {
            for (let index = 0; index < entries.length; index++) {
                const id = entries[index].id
                const previousId = workspace.getAnatomicalInstances().find(instance => instance.definition.selectable)?.definition.id
                const previousVoice = new VoiceTools(workspace, () => true)
                const active = await visit(id, index === 0 ? undefined : 1)
                check(active, "Expected an active workspace.")
                if (index) {
                    check(previousVoice.execute("get_scene_context", {}).code === "stale_specimen", "An obsolete AI tool stayed active.")
                    const currentVoice = new VoiceTools(workspace, () => true)
                    check(previousId && !currentVoice.execute("get_anatomy_info", { instance_id: previousId }).ok,
                        "The active companion accepted an instance from another specimen.")
                }
                hero.setLocalPosition(hero.getLocalPosition().add(new vec3(index + 1, 0.5, 0)))
                hero.setLocalRotation(quat.fromEulerAngles(1.04, 0.035 * (index + 1), 0.04))
                hero.setLocalScale(hero.getLocalScale().uniformScale(1.08))
                const part = active.parts.find(instance => instance.definition.extractable)
                let detached: { id: string, pose: LocalPose } | null = null
                if (part) {
                    check(workspace.extract(part.definition.id), "The approved sample part could not detach.")
                    const transform = part.object.getTransform()
                    transform.setWorldPosition(transform.getWorldPosition().add(new vec3(-15, 5, 3)))
                    transform.setWorldRotation(quat.fromEulerAngles(0.18, 0.28, 0.1))
                    transform.setWorldScale(transform.getWorldScale().uniformScale(1.12))
                    detached = { id: part.definition.id, pose: worldPose(transform) }
                }
                retired.set(id, active.parts[0].object)
                saved.set(id, { hero: readLocalPose(hero), detached, pickTargets: active.count.pickTargets,
                    nativeRenderers: active.nativeRenderers, nativeColliders: active.nativeColliders })
            }
            check(Number(evicted.length) === 5, "Forward order did not evict the five preceding imported heroes.")
            for (let index = entries.length - 2; index >= -1; index--) {
                const id = index === -1 ? entries[entries.length - 1].id : entries[index].id
                const active = await visit(id, -1)
                check(active, "Reverse visit failed to activate the workspace.")
                const prior = saved.get(id)!
                check(samePose(readLocalPose(hero), prior.hero), "Whole specimen pose was lost: " + id)
                check(active.count.pickTargets === prior.pickTargets && active.nativeColliders === prior.nativeColliders
                    && active.nativeRenderers === prior.nativeRenderers,
                    "Anatomy resources grew for " + id)
                if (id !== animalCell.id) check(isNull(retired.get(id)!), "The original imported instance survived eviction: " + id)
                if (prior.detached) {
                    const part = workspace.resolveInstance(prior.detached.id)!
                    check(workspace.isExtracted(prior.detached.id)
                        && samePose(worldPose(part.object.getTransform()), prior.detached.pose), "Detached pose was lost: " + id)
                    check(workspace.restore(prior.detached.id, false)
                        && workspace.restorationState(prior.detached.id) === "restored", "Restoration failed after visiting " + id)
                } else {
                    check(workspace.interaction.extractedIds.length === 0, "Unexpected detached anatomy on " + id)
                }
            }
            check(changed.length === 13 && evicted.length === 11, "Lifecycle callback counts differed from the planned transitions.")
            const warmId = entries[entries.length - 1].id
            await visit(animalCell.id)
            const warm1 = await visit(warmId)
            await visit(animalCell.id)
            const warm2 = await visit(warmId)
            check(warm1 && warm2 && warm1.count.objects === warm2.count.objects
                && warm1.count.colliders === warm2.count.colliders && warm1.count.interactables === warm2.count.interactables
                && Number(changed.length) === 17 && Number(evicted.length) === 11, "Repeated matching cache states grew resources or callbacks.")
            console.log("[MICROSCAPE Collection Final] " + JSON.stringify({ visited: entries.map(entry => entry.id),
                evicted, changed, snapshotsChecked: saved.size, retainedHeroes: workspace.retainedSpecimenCount,
                retainedMiniatures: gallery.retainedMiniatureCount }))
        } finally {
            removeEviction()
            removeChange()
        }
    }
}
