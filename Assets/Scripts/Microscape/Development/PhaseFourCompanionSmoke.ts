import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils"
import { CompanionMemory } from "../Voice/CompanionMemory"
import { appendTranscript } from "../Voice/VoiceTranscript"
import { orderedActionCalls } from "../Voice/VoiceReference"
import { VoiceTools } from "../Voice/VoiceTools"
import { getWorkspace } from "./PhaseOneSceneReady"

function assert(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message)
}

@component
export class PhaseFourCompanionSmoke extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const first = "mitochondrion_01"
        const second = "mitochondrion_02"
        const memory = new CompanionMemory()
        let current = true
        const tools = new VoiceTools(workspace, () => current, memory, true)
        try {
            assert(workspace.select(first).ok, "Could not select the manual anatomy target.")
            const selected = tools.execute("get_anatomy_info", { instance_id: "nucleus" }, "What does this do?")
            assert(selected.instanceId === first && selected.attachment === "attached", "The current manual selection lost to an unrelated ID.")
            const nucleus = tools.execute("get_anatomy_info", { reference: "selection" }, "What does the nucleus do?")
            assert(nucleus.anatomyTypeId === "nucleus", "Explicit anatomical language lost to the saved selection.")

            assert(workspace.beginManipulation(first, "anatomy") && workspace.extract(first), "The extraction fixture could not start.")
            assert(tools.execute("highlight_instance", { intent: "show", instance_id: second }, "Show me a mitochondrion.").code
                === "manual_manipulation", "A tool modified the scene while the learner held it.")
            workspace.endManipulation(first, true)
            assert(workspace.select("nucleus").ok, "The second manual selection did not initialize.")
            const extracted = tools.execute("get_anatomy_info", { reference: "selection" }, "What did I just take out?")
            assert(extracted.instanceId === first && extracted.attachment === "extracted", "The last extraction lost to an unrelated selection.")
            const state = tools.execute("get_scene_context", { detail: "summary" })
            assert(state.lastManipulatedInstanceId === first && state.lastExtractedInstanceId === first
                && state.instances === undefined, "The compact tool did not expose fresh workspace history.")
            const reconnect = new VoiceTools(workspace, () => current, memory, true)
            assert(reconnect.execute("get_anatomy_info", { reference: "previous", topic: "cristae" }).instanceId === first,
                "Confirmed context did not survive a new transport binding.")

            const resolved = tools.execute("resolve_anatomical_reference", { shape: "oval" }, "What's that orange oval thing?")
            assert(resolved.ok && resolved.ambiguous && workspace.interaction.highlightedId === "nucleus",
                "The read-only resolver altered the scene or missed ambiguity.")
            const proposal = tools.execute("highlight_instance", { intent: "show", color: "orange" }, "What's that orange thing?")
            assert(proposal.confirmationRequired && workspace.interaction.pendingId, "Ambiguity was treated as a confirmed identification.")
            const rejectedId = workspace.interaction.pendingId
            assert(tools.execute("highlight_instance", { intent: "confirm" }, "No.").code === "explicit_request_required",
                "An explicit rejection confirmed the pending target.")
            const correction = tools.execute("highlight_instance", { intent: "correct" }, "No, the other one.")
            assert(correction.ok && workspace.interaction.pendingId !== rejectedId && memory.rejected.has(rejectedId),
                "The correction failed to find a new candidate.")
            assert(tools.execute("highlight_instance", { intent: "confirm" }, "Yep, that's it.").ok
                && !workspace.interaction.pendingId && !!memory.confirmedId, "A natural confirmation did not settle the proposal.")
            assert(tools.execute("highlight_instance", { intent: "propose" }, "What's that orange thing?").ok, "A new proposal could not start.")
            assert(tools.execute("cancel_confirmation", {}, "Never mind.").ok && !workspace.interaction.pendingId,
                "Cancel left the pending highlight active.")
            assert(workspace.extract(second) && workspace.select(first).ok, "Could not prepare two independent extracted targets.")
            const untouched = workspace.resolveInstance(second)!.object.getTransform().getWorldPosition()
            const restoreArgs = { explicit_request: "yes", instance_id: first }
            assert(tools.execute("restore_instance", restoreArgs, "Don't restore it.").code === "explicit_request_required",
                "Negated speech authorized an action.")
            const utterance = "Put the mitochondrion back and show me the nucleus."
            const calls = [{ name: "highlight_instance" }, { name: "restore_instance" }]
            orderedActionCalls(calls, utterance)
            assert(calls[0].name === "restore_instance", "The queue did not honor the learner's order.")
            assert(tools.execute(calls[0].name, restoreArgs, utterance).status === "restoration_started"
                && tools.restorationResult(first) === null, "An animated restoration reported success before completing.")
            const deadline = getTime() + 2
            while (tools.restorationResult(first) === null && getTime() < deadline) await nextFrame()
            assert(tools.restorationResult(first)?.status === "restored" && workspace.restorationState(first) === "restored",
                "The restoration never verified its exact native pose.")
            assert(tools.execute(calls[1].name, { intent: "show" }, utterance).highlightedInstanceId === "nucleus",
                "The dependent highlight did not read scene state after restoration.")
            tools.beginTurn()
            assert(tools.execute("get_anatomy_info", {}, "Find the detached part and tell me what it does.").code === "reference_unavailable",
                "An action target leaked from an earlier turn.")
            assert(workspace.isExtracted(second) && workspace.resolveInstance(second)!.object.getTransform()
                .getWorldPosition().distance(untouched) < 0.001, "Restoration moved another detached assembly.")
            assert(tools.execute("reset_specimen", { explicit_request: "yes" }, "Reset the cell.").ok
                && workspace.isExtracted(second), "Pose reset also restored a detached target.")
            current = false
            assert(tools.execute("clear_highlights", {}, "Clear the highlight.").code === "stale_session",
                "A finished voice session kept write access.")

            const partial = "Cristae increase the surface area"
            const complete = partial + " for ATP production."
            assert(appendTranscript(partial, complete) === complete && appendTranscript(complete, complete) === complete,
                "Cumulative transcript chunks caused duplicate words.")
            console.log("[MICROSCAPE Phase 4] Selection, extraction, reconnect, ambiguity, correction, ordered restore, guards and transcripts passed.")
        } finally {
            workspace.endManipulation(first)
            if (workspace.isExtracted(first)) workspace.restore(first, false)
            if (workspace.isExtracted(second)) workspace.restore(second, false)
            workspace.clearHighlight()
            workspace.resetPose()
        }
    }
}
