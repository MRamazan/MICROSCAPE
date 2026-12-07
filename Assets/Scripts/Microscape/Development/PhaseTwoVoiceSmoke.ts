import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils"
import { readLocalPose } from "../AnatomicalRegistry"
import { VoiceSession } from "../Voice/VoiceSession"
import { VoiceTools } from "../Voice/VoiceTools"
import { getWorkspace } from "./PhaseOneSceneReady"

interface ContextInstance {
    id: string
    anatomyTypeId: string
    educationalColors: string[]
    centerInFrame: boolean
    worldPositionCm: { x: number, y: number, z: number }
    viewerPositionCm: { right: number, up: number, forward: number }
}

function assert(condition: boolean, message: string): void {
    if (!condition) throw new Error(message)
}

@component
export class PhaseTwoVoiceSmoke extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const session = new VoiceSession()
        const first = session.begin()
        if (first === null) throw new Error("Could not start the isolated state test.")
        assert(session.state === "connecting" && session.begin() === null, "Duplicate session was allowed.")
        assert(!session.move(first, "speaking") && session.move(first, "listening"), "Invalid connection transition was allowed.")

        // The provider boundary is isolated. Scene queries and focus cues below use the live Lens.
        const tools = new VoiceTools(workspace, () => session.isCurrent(first))
        const context = tools.execute("get_scene_context", { anatomy_type_id: "mitochondrion" })
        const mitochondria = context.instances as ContextInstance[]
        assert(context.ok && mitochondria.length === 4
            && mitochondria.every(instance => instance.educationalColors.includes("orange")), "Invalid scene context or missing aliases.")
        assert(tools.execute("get_scene_context", { unknown: 1 }).code === "invalid_arguments", "Invalid schema accepted.")
        assert(tools.execute("get_anatomy_info", ["mitochondrion"]).code === "invalid_arguments", "An argument array was accepted.")
        assert(tools.execute("get_anatomy_info", { anatomy_type_id: "nucleus", instance_id: "nucleus" }).code === "invalid_arguments",
            "An ambiguous anatomy lookup was accepted.")
        assert(tools.execute("extract_instance", {}).code === "unsupported_tool", "Unsupported tool was accepted.")
        assert(tools.execute("highlight_instance", { instance_id: "missing", intent: "show" }).code === "invalid_target",
            "Unknown target was accepted.")
        assert(tools.execute("highlight_instance", { instance_id: "cytoplasm", intent: "show" }).code === "invalid_target",
            "Context-only anatomy was accepted.")

        const camera = workspace.camera.getSceneObject().getTransform()
        const cameraPose = readLocalPose(camera)
        try {
            const proposal = tools.execute("highlight_instance", { intent: "propose", color: "orange" })
            const proposedId = proposal.highlightedInstanceId as string
            const proposed = mitochondria.find(instance => instance.id === proposedId)
            if (!proposal.ok || !proposed) throw new Error("The color request did not produce a real mitochondrion.")
            assert(tools.conversation.pendingInstanceId === proposedId, "Proposal did not set the application confirmation state.")
            assert(tools.execute("get_anatomy_info", { instance_id: proposedId }).code === "confirmation_pending",
                "Biology lookup ignored a pending target confirmation.")

            for (const { id } of mitochondria) {
                const instance = workspace.resolveInstance(id)
                if (!instance) throw new Error("A Preview mitochondrion binding is missing.")
                assert(workspace.hasHighlightPresentation(id) === (id === proposedId),
                    "The voice tool did not isolate the focus cue to the proposed instance.")
                for (const { visual, materials } of instance.surfaces) {
                    assert(materials.every((material, slot) => visual.getMaterial(slot).isSame(material)),
                        "The voice focus cue altered an imported biological material.")
                }
            }

            const other = mitochondria.find(instance => instance.id !== proposedId && instance.centerInFrame
                && Math.abs(instance.viewerPositionCm.up - proposed.viewerPositionCm.up) > 1)
            if (!other) throw new Error("No visible relative-correction candidate was available.")
            assert(tools.execute("highlight_instance", { intent: "confirm", instance_id: other.id }).code === "confirmation_mismatch",
                "A different pending target was incorrectly confirmed.")
            const relation = other.viewerPositionCm.up < proposed.viewerPositionCm.up ? "below" : "above"
            const correction = tools.execute("highlight_instance", { intent: "correct", relation })
            const correctedId = correction.highlightedInstanceId as string
            const corrected = mitochondria.find(instance => instance.id === correctedId)
            if (!correction.ok || !corrected) throw new Error("Relative correction is unavailable.")
            const delta = corrected.viewerPositionCm.up - proposed.viewerPositionCm.up
            assert(correctedId !== proposedId && (relation === "below" ? delta < 0 : delta > 0),
                "Relative correction chose the wrong direction or repeated the rejected candidate.")
            assert(tools.conversation.rejectedInstanceIds.includes(proposedId)
                && tools.conversation.pendingInstanceId === correctedId, "Correction state was not updated.")
            assert(tools.execute("highlight_instance", { intent: "propose", instance_id: proposedId }).code === "no_candidate",
                "A rejected candidate was proposed again.")
            assert(tools.execute("highlight_instance", { intent: "confirm", instance_id: correctedId }).ok
                && tools.conversation.pendingInstanceId === null, "Positive confirmation did not settle the target.")
            const facts = tools.execute("get_anatomy_info", { instance_id: correctedId, topic: "cristae" })
            assert(facts.ok && typeof facts.topicFact === "string" && facts.topicFact.includes("inner mitochondrial"),
                "The confirmed target did not resolve to the curated fold explanation.")
            for (let turn = 0; turn < 5; turn++) tools.rememberTurn("Test input", "Test output")
            assert(tools.turnCount === 4, "Session turn memory exceeded its limit.")

            camera.setLocalRotation(quat.fromEulerAngles(0.12, 0.31, 0))
            const changed = tools.execute("get_scene_context", { anatomy_type_id: "mitochondrion" }).instances as ContextInstance[]
            const later = changed.find(item => item.id === correctedId)
            assert(!!later && JSON.stringify(later.worldPositionCm) === JSON.stringify(corrected.worldPositionCm)
                && JSON.stringify(later.viewerPositionCm) !== JSON.stringify(corrected.viewerPositionCm),
                "Context did not update to the changed viewer pose.")

            assert(session.move(first, "processing") && session.move(first, "speaking"), "Turn state transitions failed.")
            assert(session.finish(first, true) && session.state === "unavailable", "Controlled failure did not end the current session.")
            assert(tools.execute("clear_highlights", {}).code === "stale_session"
                && workspace.getSceneContext()?.highlightedInstanceId === correctedId,
                "A late request modified the scene after failure.")
            const second = session.begin()
            assert(second !== null && second !== first && !session.move(first, "listening"), "A stale event modified the reopened session.")
            assert(session.finish(second) && session.state === "idle", "The retry did not stop cleanly.")
            const fresh = new VoiceTools(workspace, () => true)
            assert(fresh.execute("clear_highlights", {}).ok, "The specimen was unavailable after the voice failure.")
            console.log("[MICROSCAPE Phase 2] Deterministic tool, renderer, viewpoint, confirmation and session checks passed.")
        } finally {
            camera.setLocalRotation(cameraPose.rotation)
            workspace.clearHighlight()
        }
    }
}
