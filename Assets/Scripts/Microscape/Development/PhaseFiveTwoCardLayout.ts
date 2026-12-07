import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { SpatialInteraction } from "../SpatialInteraction"
import { projectPanel, overlapArea } from "../AdaptiveCardLayout"
import { projectAnatomy } from "../AnatomyGeometry"
import { childHost, informationCardWidth, informationCardHeight, inspectionControls } from "../SpatialUI"
import { VoiceCompanion } from "../Voice/VoiceCompanion"
import { VoiceTools } from "../Voice/VoiceTools"
import { subtitleSafeTop } from "../Voice/VoiceSubtitles"
import { getWorkspace } from "./PhaseOneSceneReady"

async function sampleIntervals() {
    const frames: number[] = []
    for (let index = 0; index < 140; index++) {
        await nextFrame()
        if (index >= 20) frames.push(getDeltaTime() * 1000)
    }
    frames.sort((a, b) => a - b)
    return { samples: frames.length, medianMs: frames[59], p95Ms: frames[113], maxMs: frames[119] }
}

@component
export class PhaseFiveTwoCardLayout extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const spatial = findSceneObjectByName("Spatial Controls")?.getComponent(SpatialInteraction.getTypeName())
        const information = findSceneObjectByName("Anatomy Information")
        if (!spatial || !information) throw new Error("Missing adaptive card controls.")
        const view = config?.get("view") ?? "upper-left"
        const scale = Number(config?.get("magnification") ?? "1.0")
        const timings = config?.get("sample_preview_timing") === "true"
        const cell = workspace.activeSpecimen.getTransform()
        cell.setLocalScale(vec3.one().uniformScale(workspace.baseScale * scale))
        let target = "mitochondrion_01"
        if (view === "upper-right") target = "mitochondrion_02"
        if (view === "lower") target = "centrioles"
        if (view === "nucleus") target = "nucleus"
        if (view === "edge") target = "membrane"
        if (view === "rotated") cell.setLocalRotation(quat.fromEulerAngles(1.12, 0.26, -0.13))
        if (view === "moved") cell.setLocalPosition(new vec3(-5, 2, 2))
        if (["extracted", "multiple", "combined", "detached-subtitles"].includes(view)) {
            if (!workspace.extract(target)) throw new Error("Could not detach the selected structure.")
            const part = workspace.resolveInstance(target)!.object.getTransform()
            const frame = workspace.getSceneObject().getTransform().getWorldRotation()
            part.setWorldPosition(part.getWorldPosition().add(frame.multiplyVec3(new vec3(-11, 2, 3))))
            if (view === "multiple" || view === "combined") {
                if (!workspace.extract("mitochondrion_02")) throw new Error("Could not detach the second structure.")
                const second = workspace.resolveInstance("mitochondrion_02")!.object.getTransform()
                second.setWorldPosition(second.getWorldPosition().add(frame.multiplyVec3(new vec3(9, -7, 4))))
            }
        }
        if (["subtitles", "combined", "detached-subtitles", "tour-subtitles"].includes(view)) {
            const voice = findSceneObjectByName("Voice Feasibility")?.getComponent(VoiceCompanion.getTypeName())
            const subtitles = voice?.subtitles
            if (!subtitles) throw new Error("Missing the subtitle fixture surface.")
            subtitles.receive({ session: 0, turn: 1, role: "assistant",
                text: "Preview fixture: Mitochondria make much of the ATP the cell uses." }, getTime())
        }
        if (view === "combined") {
            workspace.setWorkspaceLocked(true)
            const deadline = getTime() + 4
            while (workspace.framingInMotion && getTime() < deadline) await nextFrame()
            if (workspace.framingInMotion) throw new Error("The combined workspace did not settle.")
        }
        const withoutCard = timings ? await sampleIntervals() : null
        if (!workspace.select(target).ok) throw new Error("Selection failed for " + target)
        await sleep(480)
        const result = spatial.feedback.cardPlacement
        if (!spatial.feedback.cardVisible || !result || result.clipping > 0.02) {
            throw new Error(`The selected card is outside its allowed bounds. Visible: ${spatial.feedback.cardVisible}, clipping: ${result?.clipping}.`)
        }
        const camera = workspace.camera
        const inverse = camera.getSceneObject().getTransform().getInvertedWorldTransform()
        const transform = information.getTransform()
        const size = transform.getWorldScale()
        const card = projectPanel(camera, inverse, transform.getWorldPosition(), transform.getWorldRotation(),
            new vec3(informationCardWidth * size.x, informationCardHeight * size.y, 1.12 * size.z))
        const anatomy = projectAnatomy(camera, inverse, workspace.resolveInstance(target)!).bounds
        const overlap = card && anatomy ? overlapArea(card, anatomy) : null
        if (view === "detached-subtitles") {
            const layout = spatial.controlBounds
            if (!card || !layout?.core || card.bottom >= subtitleSafeTop || layout.core.bottom >= subtitleSafeTop
                || layout.grips.some((grip: { bottom: number }) => grip.bottom >= subtitleSafeTop)
                || (layout.dock && layout.dock.bottom >= subtitleSafeTop)) {
                throw new Error("Subtitles intersect the detached card, inspection controls, or main controls.")
            }
            if (!layout.dock || !anatomy || layout.dock.top < anatomy.bottom || layout.dock.top - anatomy.bottom > 0.025
                || Math.abs(layout.dock.left + layout.dock.right - anatomy.left - anatomy.right) > 0.012) {
                throw new Error("The detached controls must stay centered directly beneath their organelle.")
            }
        }
        console.log("[MICROSCAPE Card bounds] " + JSON.stringify({ view, scale, card, selected: anatomy,
            planned: result.rect, anatomyOverlap: result.anatomy, controlsOverlap: result.controls, layout: spatial.controlBounds }))
        if (view === "upper-left" && scale === 1 && (overlap === null || overlap > 0.001 || result.anatomy > 0.012)) {
            throw new Error("The default workspace card obscures anatomy.")
        }
        const position = transform.getLocalPosition()
        await sleep(260)
        const driftCm = transform.getLocalPosition().distance(position)
        if (view !== "combined" && driftCm > 0.1) throw new Error(`The card moved ${driftCm.toFixed(3)} cm while the layout stayed unchanged.`)
        if (timings) {
            spatial.toggleCardPin()
            console.log("[MICROSCAPE Card timing] " + JSON.stringify({ withoutCard, withCard: await sampleIntervals() }))
        }
        if (view === "tour-subtitles") {
            spatial.toggleCardPin()
            const tools = new VoiceTools(workspace, () => true, undefined, true)
            const began = tools.execute("cellular_walkthrough", { action: "start", depth: "quick" }, "Walk me through this cell.")
            const segment = tools.walkthrough.segment
            if (!began.ok || !segment || !tools.walkthrough.beginPlayback(segment.token)) {
                throw new Error("Could not start the local walkthrough layout fixture.")
            }
            await sleep(650)
            const layout = spatial.controlBounds
            const captions = findSceneObjectByName("Voice Feasibility")?.getComponent(VoiceCompanion.getTypeName())?.subtitles
            if (!layout?.voice || layout.voice.bottom >= subtitleSafeTop || !captions?.visible || !workspace.walkthroughCueActive) {
                throw new Error("The walkthrough overlaps the subtitles or did not keep its cue active.")
            }
            console.log("[MICROSCAPE Tour layout] " + JSON.stringify({ layout, subtitlesVisible: captions.visible }))
        }
        if (view === "extracted") {
            const dock = findSceneObjectByName("Inspection Controls")!
            const recovery = childHost(findSceneObjectByName("Cell Actions")!, "Locate")
            const viewer = camera.getSceneObject().getTransform()
            const part = workspace.resolveInstance(target)!
            const partTransform = part.object.getTransform()
            const original = partTransform.getWorldPosition()
            const placements = []
            for (const position of [new vec2(0.24, 0.44), new vec2(0.76, 0.44), new vec2(0.73, 0.29)]) {
                partTransform.setWorldPosition(camera.screenSpaceToWorldSpace(position, 91))
                await sleep(650)
                const mount = dock.getTransform()
                const box = projectPanel(camera, inverse, mount.getWorldPosition(), mount.getWorldRotation(),
                    new vec3(inspectionControls.width, inspectionControls.height, 0.45))
                const { bounds: partBounds, projected: partCenter } = projectAnatomy(camera, inverse, part)
                const cardCenter = camera.worldSpaceToScreenSpace(transform.getWorldPosition())
                const faceDot = (panel: Transform) => panel.getWorldRotation().multiplyVec3(new vec3(0, 0, 1))
                    .dot(viewer.getWorldPosition().sub(panel.getWorldPosition()).normalize())
                if (!dock.enabled || !box || !partBounds || box.top < partBounds.bottom || box.top - partBounds.bottom > 0.025
                    || Math.abs(box.left + box.right - partBounds.left - partBounds.right) > 0.012 || recovery.enabled) {
                    throw new Error("The full inspection dock must follow beneath the visible part.")
                }
                if (!spatial.feedback.cardVisible || !partCenter || cardCenter.y > partCenter.y + 0.001) {
                    throw new Error("The detached information card is missing or below the selected part: "
                        + JSON.stringify({ part: partCenter, card: cardCenter, visible: spatial.feedback.cardVisible }))
                }
                if (faceDot(mount) < 0.995 || !spatial.feedback.cardVisible || faceDot(transform) < 0.995) {
                    throw new Error("The detached inspection surfaces do not face the viewer.")
                }
                placements.push({ x: position.x, y: position.y, partBottom: partBounds.bottom, dockTop: box.top,
                    dockFace: faceDot(mount), cardFace: faceDot(transform), cardY: cardCenter.y })
            }
            partTransform.setWorldPosition(viewer.getWorldTransform().multiplyPoint(new vec3(180, 0, -90)))
            await sleep(220)
            if (dock.enabled || !recovery.enabled) throw new Error("The off-screen part lost its Locate recovery action.")
            partTransform.setWorldPosition(original)
            await sleep(560)
            console.log("[MICROSCAPE Detached inspection] " + JSON.stringify(placements))
        }
        console.log("[MICROSCAPE Card audit] " + JSON.stringify({ view, scale, target, clipping: result.clipping,
            anatomyOverlap: result.anatomy, controlOverlap: result.controls, selectedViewOverlap: overlap, rect: card,
            localDriftCm: driftCm, locked: workspace.workspaceLocked }))
    }
}
