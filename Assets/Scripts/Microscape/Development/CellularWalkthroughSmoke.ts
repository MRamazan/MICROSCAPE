import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import type { SpecimenWorkspace } from "../SpecimenWorkspace"
import { SpecimenGallery } from "../SpecimenGallery"
import { VoiceTools } from "../Voice/VoiceTools"
import { walkthroughPlan } from "../Voice/WalkthroughPlans"

function check(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message)
}

function pose(workspace: SpecimenWorkspace) {
    return JSON.stringify(workspace.getSceneContext()?.instances.map(part => [
        part.id, part.atNativeParent, part.attached, part.worldPositionCm, part.worldRotation, part.worldScale,
    ]))
}

@component
export class CellularWalkthroughSmoke extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        await nextFrame()
        const gallery = findSceneObjectByName("Specimen Gallery")?.getComponent(SpecimenGallery.getTypeName())
        check(gallery, "The specimen gallery was unavailable.")
        const workspace = gallery.workspace
        const view = config?.get("view") ?? "regression"
        const open = async (id: string) => {
            gallery.openGallery()
            check(gallery.selectGalleryEntry(id), "Specimen was unavailable: " + id)
            gallery.enterWorkspace(false)
            await nextFrame()
            check(workspace.activeDefinition.id === id, "Wrong specimen became active.")
        }
        const specimens = view === "regression" ? gallery.availableSpecimens.map(entry => entry.id) : ["animal-cell"]
        for (const specimen of specimens) {
            await open(specimen)
            if (specimen === "animal-cell") {
                check(workspace.extract("mitochondrion_02"), "Fixture could not detach a mitochondrion.")
                workspace.select("mitochondrion_03")
            }
            const initialHighlight = workspace.interaction.highlightedId
            const before = pose(workspace)
            const bindings = workspace.getAnatomicalInstances().map(part => ({
                part, parent: part.object.getParent(), position: part.object.getTransform().getLocalPosition(),
                rotation: part.object.getTransform().getLocalRotation(), scale: part.object.getTransform().getLocalScale(),
            }))
            const voice = new VoiceTools(workspace, () => true, undefined, true)
            const tour = voice.walkthrough
            const command = (action: string, extra: object = {}) =>
                voice.execute("cellular_walkthrough", { action, ...extra }, "Walk me through this lesson.")
            check(!command("start", { specimen_id: "obsolete" }).ok, "A stale specimen ID was accepted.")
            const processes = view === "secretion" ? ["protein-secretion"]
                : specimen === "animal-cell" && view === "regression" ? ["overview", "protein-synthesis", "protein-secretion"]
                : specimen === "plant-cell" ? ["overview", "photosynthesis", "protein-secretion"]
                : specimen === "neuron" ? ["overview", "neuron-signal"] : ["overview"]
            for (const process of processes) {
                const plan = walkthroughPlan(specimen, process)!
                const covered = new Set(plan.flatMap(step => [...step.types]))
                if (process === "overview") check(workspace.getAnatomicalInstances().every(x => covered.has(x.definition.typeId)),
                    "Missing anatomy in the overview for " + specimen)
                check(command("start", { process }).ok, "Could not start " + process)
                check(voice.execute("reset_specimen", { explicit_request: "yes" }, "Reset the specimen.").code === "tour_read_only",
                    "A scene mutation was permitted during a walkthrough.")
                for (let index = 0; index < plan.length; index++) {
                    const step = plan[index]
                    const segment = tour.segment
                    check(segment?.stepId === step.id && tour.status.highlightedIds.length === 0, "Cue started early or wrong step was prepared.")
                    check(segment.specimenId === specimen && segment.specimenName === workspace.activeDefinition.name,
                        "Narration was missing the current specimen identity.")
                    check(tour.beginPlayback(segment.token), "Fixture playback could not activate its cue.")
                    const ids = workspace.getAnatomicalInstances().filter(part =>
                        part.definition.selectable && step.types.includes(part.definition.typeId)).map(part => part.definition.id)
                    check(tour.status.highlightedIds.join() === ids.join(), "Wrong native anatomy was highlighted.")
                    if (step.id === "mitochondria" && specimen === "animal-cell") check(ids.length === 4, "The mitochondrial group was incomplete.")
                    await nextFrame()
                    check(pose(workspace) === before, "Narration changed native anatomy.")
                    check(bindings.every(({ part, parent, position, rotation, scale }) => {
                        const transform = part.object.getTransform()
                        return !!parent?.isSame(part.object.getParent()) && position.distance(transform.getLocalPosition()) < 0.0001
                            && Math.abs(rotation.dot(transform.getLocalRotation())) > 0.99999
                            && scale.distance(transform.getLocalScale()) < 0.0001
                    }), "Narration changed a local pose or parent.")
                    if ((view === "intro" && index === 0) || (view === "group" && step.id === "mitochondria")
                        || (view === "secretion" && step.id === "golgi")) {
                        console.log("[MICROSCAPE Walkthrough] " + JSON.stringify({ fixture: true, process, step: step.id, ids }))
                        await sleep(600)
                        return
                    }
                    let completion = segment.token
                    if (index === 0) {
                        check(command("pause").ok && !tour.playbackDrained(completion), "A paused segment accepted obsolete completion.")
                        check(tour.status.highlightedIds.join() === ids.join(), "Pause cleared the current cue.")
                        if (ids.length) check(voice.execute("get_anatomy_info", { reference: "inspection" }, "What does this do?").instanceId === ids[0],
                            "Follow-up did not resolve the narrated anatomy.")
                        if (plan.length > 1) check(command("next").ok && command("previous").ok, "Step navigation failed.")
                        check(command("repeat").ok && command("pause").ok && command("resume").ok, "Replay or resume failed.")
                        completion = tour.segment!.token
                        check(tour.beginPlayback(completion), "Replay cue did not start.")
                    }
                    check(tour.playbackDrained(completion), "Fixture drain did not advance exactly one step.")
                    check(!tour.playbackDrained(completion), "Duplicate drain advanced the tour.")
                }
                check(!tour.active && !workspace.walkthroughHighlightIds.length, "Completion left a tour highlight active.")
                check(workspace.interaction.highlightedId === initialHighlight && pose(workspace) === before,
                    "Completion altered prior highlights or native anatomy.")
                console.log("[MICROSCAPE Walkthrough] " + JSON.stringify({ fixture: true, specimen, process, steps: plan.length }))
            }
            check(command("start").ok && tour.beginPlayback(tour.segment!.token), "Could not prepare cancellation.")
            const oldToken = tour.segment!.token
            gallery.openGallery()
            check(!tour.playbackDrained(oldToken) && !workspace.walkthroughHighlightIds.length, "Gallery accepted an obsolete cue.")
            tour.stop()
        }
    }
}
