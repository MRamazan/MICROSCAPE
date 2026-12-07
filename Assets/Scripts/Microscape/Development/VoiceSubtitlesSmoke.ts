import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { SpatialInteraction } from "../SpatialInteraction"
import { VoiceCompanion } from "../Voice/VoiceCompanion"
import { subtitleSafeTop } from "../Voice/VoiceSubtitles"
import { getWorkspace, openWorkspaceForTest } from "./PhaseOneSceneReady"

function check(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message)
}

@component
export class VoiceSubtitlesSmoke extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        openWorkspaceForTest()
        await nextFrame()
        const workspace = getWorkspace()
        const voice = findSceneObjectByName("Voice Feasibility")?.getComponent(VoiceCompanion.getTypeName()) as VoiceCompanion
        const subtitles = voice?.subtitles
        check(subtitles && !subtitles.visible, "Subtitles must launch hidden.")
        check(!findSceneObjectByName("Conversation Window"), "The previous conversation window remains in the scene.")
        check(workspace.select("mitochondrion_02").ok, "The mitochondrion could not be selected.")
        await nextFrame()
        const bracket = findSceneObjectByName("Selection Brackets")
        const renderedBracket = bracket?.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
        const ink = renderedBracket?.mainMaterial?.mainPass
        check(bracket?.enabled && ink.lineWidth === 4, "The stronger selection brackets were not rendered.")
        const id = "mitochondrion_02"
        check(workspace.extract(id) && workspace.select(id).ok, "Could not prepare the detached marker.")
        const part = workspace.resolveInstance(id)!.object.getTransform()
        part.setWorldPosition(workspace.camera.screenSpaceToWorldSpace(new vec2(0.3, 0.45), 90))
        await nextFrame()
        await nextFrame()
        const projectedStrokeScale = () => {
            const transform = bracket.getTransform()
            const center = transform.getWorldPosition()
            const up = transform.getWorldRotation().multiplyVec3(vec3.up()).uniformScale(transform.getWorldScale().y)
            return Math.abs(workspace.camera.worldSpaceToScreenSpace(center.add(up)).y
                - workspace.camera.worldSpaceToScreenSpace(center).y)
        }
        const strokeScale = projectedStrokeScale()
        part.setWorldScale(part.getWorldScale().uniformScale(1.65))
        await nextFrame()
        await nextFrame()
        check(bracket.enabled && Math.abs(projectedStrokeScale() - strokeScale) < 0.001,
            "Resizing changed the selection stroke scale.")
        check(workspace.restore(id, false) && workspace.select(id).ok, "Could not restore the resize fixture.")
        await nextFrame()

        const now = getTime()
        const first = { session: 0, turn: 1 }
        subtitles.receive({ ...first, role: "learner", text: "What makes" }, now)
        subtitles.receive({ ...first, role: "learner", text: "What makes ATP in the cell?" }, now)
        check(subtitles.text.replace(/\s+/g, " ") === "You: What makes ATP in the cell?",
            "Learner transcription did not replace the partial subtitle.")
        subtitles.receive({ ...first, role: "assistant", text: "Mitochondria make much of the ATP the cell uses." }, now)
        subtitles.receive({ ...first, role: "learner", text: "Late learner transcript." }, now)
        check(subtitles.text.startsWith("Assistant:") && !subtitles.text.includes("Late learner"), "A late learner line replaced the reply.")
        await sleep(400)
        const host = findSceneObjectByName("Voice Subtitles")
        check(host?.enabled && subtitles.visible, "Assistant subtitle was not rendered.")
        const transform = host.getTransform()
        const screen = workspace.camera.worldSpaceToScreenSpace(transform.getWorldPosition())
        check(Math.abs(screen.x - 0.5) < 0.015 && screen.y > subtitleSafeTop && screen.y < 0.98,
            "The caption is not centered at the bottom of the view.")
        const spatial = findSceneObjectByName("Spatial Controls")?.getComponent(SpatialInteraction.getTypeName()) as SpatialInteraction
        check(spatial.controlBounds?.core && spatial.controlBounds.core.bottom < subtitleSafeTop,
            "The primary controls overlap the subtitle lane.")
        check(voice.voiceControlLabel === "Start voice", "A subtitle fixture started voice.")
        subtitles.update(now + 3)
        subtitles.update(now + 6)
        subtitles.update(now + 9)
        check(!subtitles.visible, "Subtitles stayed visible after the reading interval.")
        const followUp = getTime()
        subtitles.receive({ session: 0, turn: 2, role: "assistant", text: "Preview fixture: Cristae give the inner membrane more room for proteins that make ATP." }, followUp)
        check(subtitles.text.startsWith("Assistant: Preview fixture:"), "The subtitle skipped the beginning of a long reply.")
        subtitles.update(followUp + 2)
        subtitles.update(followUp + 4.5)
        check(subtitles.text.split("\n").length <= 2 && subtitles.text.trimEnd().endsWith("ATP."),
            "A long subtitle must advance to the final words in readable two-line pages.")
        const queueTime = getTime()
        subtitles.receive({ session: 0, turn: 3, role: "assistant",
            text: "The inner folds are called cristae. They give the membrane more space for proteins that make ATP.",
            audio: { duration: 8, queuedUntil: queueTime + 12, complete: true } }, queueTime)
        const opening = subtitles.text
        subtitles.update(queueTime + 3)
        check(subtitles.text === opening, "The subtitle advanced before queued audio could play.")
        subtitles.update(queueTime + 12)
        check(subtitles.text.trimEnd().endsWith("ATP."), "The final subtitle did not line up with the end of the queued audio.")
        subtitles.receive({ session: 0, turn: 4, role: "assistant", text: "Cristae help mitochondria make ATP." }, getTime())
        console.log("[MICROSCAPE Subtitles] " + JSON.stringify({ x: screen.x, y: screen.y, bracketWidth: ink.lineWidth,
            coreBottom: spatial.controlBounds.core.bottom, lines: subtitles.text.split("\n").length }))
    }
}
