import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { findSceneObjectByName, nextFrame } from "Leaf.lspkg/Utils/common/Utils"
import { VoiceCompanion } from "../Voice/VoiceCompanion"
import { getWorkspace } from "./PhaseOneSceneReady"

@component
export class PhaseFourGatewayText extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const voice = findSceneObjectByName("Voice Feasibility")?.getComponent(VoiceCompanion.getTypeName()) as VoiceCompanion
        const target = "mitochondrion_01"
        const untouched = "mitochondrion_03"
        if (!voice || !workspace.extract(target) || !workspace.extract(untouched) || !workspace.select(target).ok) {
            throw new Error("Could not prepare the two detached developer test assemblies.")
        }
        const camera = workspace.camera
        workspace.resolveInstance(target)!.object.getTransform().setWorldPosition(camera.screenSpaceToWorldSpace(new vec2(-0.22, 0.5), 99))
        const independent = workspace.resolveInstance(untouched)!.object.getTransform()
        const before = independent.getWorldPosition()
        const beforeRotation = independent.getWorldRotation()
        const beforeScale = independent.getWorldScale()
        try {
            const result = await voice.runDeveloperTextCheck([
                "What does this do?",
                "Locate this organelle and tell me why it has folds.",
                "Put it back and show me the nucleus.",
            ])
            const interactions = workspace.interaction.recentInteractions
            const locate = interactions.findIndex(item => item.source === "ai" && item.action === "locate" && item.instanceId === target)
            const restore = interactions.findIndex(item => item.source === "ai" && item.action === "restore" && item.instanceId === target)
            const show = interactions.findIndex(item => item.source === "ai" && item.action === "select" && item.instanceId === "nucleus")
            const rotation = independent.getWorldRotation()
            const rotationError = Math.hypot(rotation.x - beforeRotation.x, rotation.y - beforeRotation.y,
                rotation.z - beforeRotation.z, rotation.w - beforeRotation.w)
            const evidence = {
                mode: "developer_text", reason: result.reason, turns: result.turns,
                locateWasExecuted: locate >= 0,
                restoreWasExecuted: restore >= 0 && workspace.restorationState(target) === "restored",
                restoreBeforeHighlight: restore >= 0 && show > restore,
                unrelatedPositionPreserved: independent.getWorldPosition().distance(before) < 0.001,
                unrelatedRotationPreserved: rotationError < 0.001,
                unrelatedScalePreserved: independent.getWorldScale().distance(beforeScale) < 0.001,
                unrelatedStayedDetached: workspace.isExtracted(untouched),
                highlightedInstanceId: result.highlightedInstanceId,
            }
            console.log("[MICROSCAPE Phase 4 Gateway] " + JSON.stringify(evidence))
            if (result.reason !== "developer_text_complete" || result.turns.length !== 3 || result.turns.some(turn => !turn.audioChunks)) {
                throw new Error("The provider did not return all three developer text replies with audio.")
            }
            if (!evidence.locateWasExecuted || !evidence.restoreWasExecuted || !evidence.restoreBeforeHighlight
                || !evidence.unrelatedPositionPreserved || !evidence.unrelatedRotationPreserved || !evidence.unrelatedScalePreserved
                || !evidence.unrelatedStayedDetached || result.highlightedInstanceId !== "nucleus") {
                throw new Error("The live tool sequence did not produce the expected scene results.")
            }
        } finally {
            if (workspace.isExtracted(target)) workspace.restore(target, false)
            if (workspace.isExtracted(untouched)) workspace.restore(untouched, false)
        }
    }
}
