import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { SpecimenGallery } from "../SpecimenGallery"
import { VoiceCompanion } from "../Voice/VoiceCompanion"

@component
export class PhaseTwoGatewayText extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        const companion = findSceneObjectByName("Voice Feasibility")?.getComponent(VoiceCompanion.getTypeName()) as VoiceCompanion
        if (!companion) throw new Error("The developer text verification could not locate the voice component.")
        const mode = config?.get("mode")
        if (mode === "inspection" || mode === "inspection-walkthrough" || mode === "walkthrough") {
            await this.showDemo(companion, mode)
            return
        }
        const result = await companion.runDeveloperTextCheck([
            "Show me a mitochondrion. Highlight exactly one and briefly tell me what it does.",
            "Why does it have those folds?",
        ])
        console.log(`[MICROSCAPE Voice] ${JSON.stringify({ event: "developer_text_result", ...result })}`)
        if (result.reason !== "developer_text_complete") throw new Error(`Gateway text verification ended at ${result.reason}.`)
        if (!result.highlightedInstanceId?.startsWith("mitochondrion_")) {
            throw new Error("The live model did not highlight a mitochondrion.")
        }
        if (result.turns.length !== 2 || result.turns.some(turn => turn.audioChunks === 0)) {
            throw new Error("Both text turns must return PCM output.")
        }
        if (!result.turns[1].explainsFolds) throw new Error("The follow-up transcript did not explain mitochondrial folds.")
    }

    private async showDemo(companion: VoiceCompanion, mode: "inspection" | "inspection-walkthrough" | "walkthrough"): Promise<void> {
        if (!global.deviceInfoSystem.isEditor()) throw new Error("The typed demo only runs in Lens Studio.")
        const gallery = findSceneObjectByName("Specimen Gallery")?.getComponent(SpecimenGallery.getTypeName()) as SpecimenGallery
        if (!gallery) throw new Error("The specimen gallery is unavailable.")
        gallery.openGallery()
        if (!gallery.selectGalleryEntry("animal-cell")) throw new Error("Could not open Animal Cell.")
        gallery.enterWorkspace(false)
        await sleep(1600)

        if (mode !== "walkthrough") await this.showInspection(companion, gallery.workspace, mode === "inspection-walkthrough")
        if (mode === "inspection") return

        const narrated = new Set<number>()
        let total = 0
        let finished = false
        const pending = companion.runDeveloperTextCheck([
            "Walk me through the animal cell and highlight each structure as you explain it. Start the cellular_walkthrough tool now with action start, process overview, and depth quick. Leave specimen_id and all other optional fields unset. Use one short sentence per step.",
        ]).finally(() => { finished = true })
        while (!finished) {
            const status = companion.walkthroughStatus
            if (status?.phase === "narrating" && !narrated.has(status.step)) {
                narrated.add(status.step)
                total = status.total
                console.log("[MICROSCAPE Typed Demo] " + JSON.stringify({ stage: "walkthrough_step", ...status }))
            }
            await nextFrame()
        }
        const lesson = await pending
        if (lesson.reason !== "developer_text_complete" || total === 0 || narrated.size !== total
            || lesson.turns.filter(turn => turn.audioChunks > 0).length < total) {
            throw new Error("The live walkthrough did not narrate every step. " + JSON.stringify({
                reason: lesson.reason, total, narrated: [...narrated], replies: lesson.turns.length,
            }))
        }
        console.log("[MICROSCAPE Typed Demo] " + JSON.stringify({ stage: "walkthrough_complete", total }))
    }

    private async showInspection(companion: VoiceCompanion, workspace: SpecimenGallery["workspace"], restore: boolean): Promise<void> {
        const inspection = await companion.runDeveloperTextCheck([
            "Take out a mitochondrion, make it bigger, and rotate it one full turn. Please do all three as one guided inspection, then briefly say what a mitochondrion does.",
        ], true)
        const motion = workspace.automaticInspection
        if (inspection.reason !== "developer_text_complete" || !inspection.turns.some(turn => turn.audioChunks > 0)
            || !motion || motion.status !== "completed" || motion.degrees < 359.9
            || !workspace.isExtracted(motion.instanceId)) {
            throw new Error("The live inspection did not complete a detached full turn with audio. " + JSON.stringify({
                reason: inspection.reason, audio: inspection.turns.map(turn => turn.audioChunks), motion,
            }))
        }
        console.log("[MICROSCAPE Typed Demo] " + JSON.stringify({ stage: "inspection_complete", motion }))
        if (!restore) return
        await sleep(1800)
        if (!workspace.restore(motion.instanceId)) throw new Error("Could not return the mitochondrion for the walkthrough.")
        await sleep(850)
        if (workspace.restorationState(motion.instanceId) !== "restored") throw new Error("The mitochondrion did not return to its native pose.")
        workspace.clearHighlight()

    }
}
