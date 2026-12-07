import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { VoiceCompanion } from "../Voice/VoiceCompanion"
import { overlapArea, projectPanel } from "../AdaptiveCardLayout"
import { projectAnatomy } from "../AnatomyGeometry"
import { voicePanelSize } from "../Voice/VoicePanel"
import type { VoiceState } from "../Voice/VoiceSession"
import { SpatialInteraction } from "../SpatialInteraction"
import { getWorkspace } from "./PhaseOneSceneReady"

@component
export class PhaseFiveVisualFixture extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        if (!global.deviceInfoSystem.isEditor()) throw new Error("This visual fixture is only available in the editor.")
        await nextFrame()
        const workspace = getWorkspace()
        const view = config?.get("view") ?? "layout"
        const voiceState = config?.get("voice_state") ?? "idle"
        const scale = Number(config?.get("magnification") ?? "1.0")
        workspace.activeSpecimen.getTransform().setLocalScale(vec3.one().uniformScale(workspace.baseScale * scale))
        if (config?.get("locked") === "true") workspace.setWorkspaceLocked(true)
        const first = "mitochondrion_01"
        const second = "mitochondrion_02"
        if (view === "card") workspace.select(first)
        if (["extracted", "multiple", "locator", "restoration"].includes(view)) {
            const firstPart = workspace.resolveInstance(first)!.object.getTransform()
            if (!workspace.extract(first)) throw new Error("The fixture could not detach the first mitochondrion.")
            const camera = workspace.camera.getSceneObject().getTransform()
            const frame = camera.getWorldTransform()
            const position = camera.getInvertedWorldTransform().multiplyPoint(firstPart.getWorldPosition())
            firstPart.setWorldPosition(frame.multiplyPoint(position.add(new vec3(-12, 1.5, 2))))
            workspace.select(first)
            if (view === "multiple") {
                const secondPart = workspace.resolveInstance(second)!.object.getTransform()
                if (!workspace.extract(second)) throw new Error("The fixture could not detach the second mitochondrion.")
                const secondPosition = camera.getInvertedWorldTransform().multiplyPoint(secondPart.getWorldPosition())
                secondPart.setWorldPosition(frame.multiplyPoint(secondPosition.add(new vec3(10, -9, 3))))
                workspace.select(first)
            }
            if (view === "locator") {
                firstPart.setWorldPosition(frame.multiplyPoint(new vec3(-150, 8, -88)))
                workspace.locate(first)
            }
        }
        const captions = ["subtitles", "long-subtitles", "font-comparison"].includes(view)
        const voice = findSceneObjectByName("Voice Feasibility")?.getComponent(VoiceCompanion.getTypeName())
        if (captions) {
            const subtitles = voice?.subtitles
            if (!subtitles) throw new Error("The subtitle surface did not initialize.")
            const frame = { session: 0, turn: 1 }
            const reply = "Preview fixture: The folds are called cristae. They give the inner membrane more surface area for proteins that make ATP, which powers much of the cell's work."
            const longer = reply + " As the cell uses energy, ATP transfers some of that energy to processes such as moving materials, building molecules, and maintaining the cell's balance."
            subtitles.receive({ ...frame, role: "assistant", text: view === "long-subtitles" ? longer : reply }, getTime())
            if (subtitles.text.split("\n").length > 2) throw new Error("The subtitle exceeded two lines.")
        }
        if (view === "voice-state") {
            if (!voice || !["idle", "connecting", "listening", "processing", "speaking", "unavailable"].includes(voiceState)) {
                throw new Error("The visual voice state is unavailable.")
            }
            // Exercise the same presentation as a real session without opening a connection or starting audio capture.
            voice["presentVoiceState"](voiceState as VoiceState)
            const action = voiceState === "idle" || voiceState === "unavailable" ? "Start voice" : "Stop voice"
            if (voice.voiceControlLabel !== action) {
                throw new Error("The voice action disagrees with the current state.")
            }
        }
        await sleep(650)
        if (view === "font-comparison") {
            const font = requireAsset("../../../Fonts/Space Grotesk.ttf") as Font
            const host = findSceneObjectByName("Voice Subtitles")
            if (host) visitText(host, [], text => { text.font = font; text.weight = 400 })
            await nextFrame()
        }
        const actual = workspace.activeSpecimen.getTransform().getLocalScale().x / workspace.baseScale
        if (Math.abs(actual - scale) > 0.001) throw new Error("The visual fixture magnification did not apply.")
        const screen = (name: string) => {
            const target = findSceneObjectByName(name)
            if (!target) throw new Error("Missing visual fixture anchor: " + name)
            const point = workspace.camera.worldSpaceToScreenSpace(target.getTransform().getWorldPosition())
            return { x: point.x, y: point.y }
        }
        console.log("[MICROSCAPE Phase 5] Visual fixture " + JSON.stringify({
            view, scale: actual, visibleWidthCm: 32 * actual, extracted: workspace.interaction.extractedIds,
            selected: workspace.interaction.selectedId,
            screen: { ring: screen("Specimen Ring"), slider: screen("Scale Cell"), voice: screen("Voice Feasibility"),
                subtitles: captions ? screen("Voice Subtitles") : null },
        }))
        const controlLayout = findSceneObjectByName("Spatial Controls")?.getComponent(SpatialInteraction.getTypeName())?.controlBounds
        if (controlLayout) console.log("[MICROSCAPE Review Layout] " + JSON.stringify({ view, voiceState, scale, controlLayout }))
        if (config?.get("text_audit") === "true") {
            const projection = workspace.camera
            const camera = projection.getSceneObject().getTransform().getWorldPosition()
            const origin = projection.screenSpaceToWorldSpace(new vec2(0.5, 0.5), 100)
            const spanAngle = (a: vec2, b: vec2) => 2 * Math.atan2(
                projection.screenSpaceToWorldSpace(a, 100).distance(projection.screenSpaceToWorldSpace(b, 100)) / 2,
                origin.distance(camera)) * 180 / Math.PI
            console.log("[MICROSCAPE Projection] " + JSON.stringify({ aspect: projection.aspect, configuredFov: projection.fov,
                deviceProperties: projection.devicePropertyUsage, horizontal: spanAngle(new vec2(0, 0.5), new vec2(1, 0.5)),
                vertical: spanAngle(new vec2(0.5, 0), new vec2(0.5, 1)), locked: workspace.workspaceLocked }))
            this.auditBounds(workspace, view)
            visitText(workspace.getSceneObject(), [], (text, path) => {
                const transform = text.getSceneObject().getTransform()
                const scale = transform.getWorldScale()
                const textBox = text.layoutRect.getSize()
                const distance = transform.getWorldPosition().distance(camera)
                const bounds = text.worldAabbMax().sub(text.worldAabbMin())
                console.log("[MICROSCAPE Readability] " + JSON.stringify({ name: path[path.length - 1], value: text.text,
                    font: text.font?.name, weight: text.weight, size: text.size, spacing: text.lineSpacing,
                    letterSpacing: text.letterSpacing, alpha: text.textFill.color.w,
                    panelScale: scale.y, distanceCm: distance, rectCm: [textBox.x * scale.x, textBox.y * scale.y],
                    boundsHeightCm: bounds.y, boundsAngleDeg: 2 * Math.atan2(bounds.y / 2, distance) * 180 / Math.PI,
                }))
            })
        }
        if (config?.get("orientation_change") === "true") {
            const deadline = getTime() + 4
            while (workspace.framingInMotion && getTime() < deadline) await nextFrame()
            if (workspace.framingInMotion) throw new Error("The initial lock animation did not settle.")
            const camera = workspace.camera
            const oldDeviceUsage = camera.devicePropertyUsage
            const oldAspect = camera.aspect
            const oldFov = camera.fov
            const cell = workspace.activeSpecimen.getTransform()
            const root = workspace.getSceneObject().getTransform()
            const frame = root.getWorldPosition()
            const cellPosition = cell.getWorldPosition()
            const cellScale = cell.getLocalScale()
            const detached = workspace.interaction.extractedIds.map(id => {
                const transform = workspace.resolveInstance(id)!.object.getTransform()
                return { transform, position: transform.getWorldPosition(), scale: transform.getWorldScale(),
                    rotation: transform.getWorldRotation() }
            })
            try {
                camera.devicePropertyUsage = Camera.DeviceProperty.None
                for (const aspect of [16 / 9, 9 / 16]) {
                    camera.aspect = aspect
                    await sleep(750)
                    this.auditBounds(workspace, `same-session ${aspect.toFixed(3)}`)
                    const rootDrift = root.getWorldPosition().distance(frame)
                    const cellDrift = cell.getWorldPosition().distance(cellPosition)
                    if (rootDrift > 0.001 || cellDrift > 0.001 || cell.getLocalScale().distance(cellScale) > 0.001 || !workspace.workspaceLocked
                        || detached.some(({ transform, position, rotation, scale }) =>
                            transform.getWorldPosition().distance(position) > 0.001
                            || transform.getWorldScale().distance(scale) > 0.001
                            || Math.abs(transform.getWorldRotation().dot(rotation)) < 0.99999)) {
                        throw new Error(`Projection changes altered locked workspace or anatomy transforms (frame ${rootDrift}, cell ${cellDrift}).`)
                    }
                }
                console.log("[MICROSCAPE Visibility] Same-session aspect changes preserved the locked frame, magnification and "
                    + detached.length + " detached transforms.")
            } finally {
                camera.aspect = oldAspect
                camera.fov = oldFov
                camera.devicePropertyUsage = oldDeviceUsage
            }
        }
        if (config?.get("timing") === "true") {
            const intervals: number[] = []
            for (let index = 0; index < 124; index++) {
                await nextFrame()
                if (index >= 4) intervals.push(getDeltaTime() * 1000)
            }
            intervals.sort((a, b) => a - b)
            console.log("[MICROSCAPE Visibility timing] " + JSON.stringify({ samples: intervals.length,
                medianMs: intervals[59], p95Ms: intervals[113], maxMs: intervals[119] }))
        }
        if (view === "restoration") workspace.restore(first)
    }

    private auditBounds(workspace: ReturnType<typeof getWorkspace>, view: string): void {
        const camera = workspace.camera
        const inverse = camera.getSceneObject().getTransform().getInvertedWorldTransform()
        const anatomy = projectAnatomy(camera, inverse, workspace.resolveInstance("membrane")!).bounds
        const bounds = (name: string, width: number, height: number) => {
            const object = findSceneObjectByName(name)
            if (!object?.enabled) return null
            const transform = object.getTransform()
            const size = transform.getWorldScale().mult(new vec3(width, height, 1.5))
            return projectPanel(camera, inverse, transform.getWorldPosition(), transform.getWorldRotation(), size)
        }
        const voice = bounds("Voice Feasibility", voicePanelSize.width, voicePanelSize.height)
        const framing = bounds("Workspace Framing Controls", workspace.workspaceLocked ? 23.4 : 15, 3.45)
        console.log("[MICROSCAPE Visibility] " + JSON.stringify({
            view, anatomy, voice, framing,
            voiceOverlap: voice && anatomy ? overlapArea(voice, anatomy) : null,
            framingOverlap: framing && anatomy ? overlapArea(framing, anatomy) : null,
        }))
    }
}

function visitText(root: SceneObject, path: string[], visit: (text: Text, path: string[]) => void): void {
    if (!root.enabled) return
    const text = root.getComponent("Component.Text") as Text | null
    if (text?.enabled && text.text) visit(text, path)
    for (let index = 0; index < root.getChildrenCount(); index++) {
        const child = root.getChild(index)
        visitText(child, text ? path : [...path, root.name], visit)
    }
}
