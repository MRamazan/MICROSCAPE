import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { anatomyBounds } from "../AnatomyGeometry"
import { SpecimenGallery } from "../SpecimenGallery"
import { SpatialInteraction } from "../SpatialInteraction"
import { knowledgeFor } from "../Voice/BiologyKnowledge"
import { VoiceTools } from "../Voice/VoiceTools"

function check(value: unknown, description: string): asserts value {
    if (!value) throw new Error(description)
}

function frameStats(values: number[]) {
    const ordered = values.slice().sort((a, b) => a - b)
    return { samples: values.length, medianMs: ordered[Math.floor(values.length / 2)],
        p95Ms: ordered[Math.floor(values.length * 0.95)], maxMs: ordered[ordered.length - 1] }
}

@component
export class GuidedInspectionSmoke extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        await nextFrame()
        const gallery = findSceneObjectByName("Specimen Gallery")?.getComponent(SpecimenGallery.getTypeName())
        const spatial = findSceneObjectByName("Spatial Controls")?.getComponent(SpatialInteraction.getTypeName())
        check(gallery && spatial, "Workspace controllers were unavailable.")
        const workspace = gallery.workspace
        const specimen = config?.get("specimen") ?? "animal-cell"
        const view = config?.get("view") ?? "motion"
        gallery.openGallery()
        check(gallery.selectGalleryEntry(specimen), "The gallery entry was unavailable.")
        gallery.enterWorkspace(false)
        await sleep(700)
        let current = true
        const voice = new VoiceTools(workspace, () => current, undefined, true)
        const target = config?.get("target") || ""
        const parts = workspace.getAnatomicalInstances()
        for (const part of parts) {
            const entry = knowledgeFor(part.definition.typeId, specimen)
            const result = voice.execute("get_anatomy_info", { anatomy_type_id: part.definition.typeId })
            check(entry?.description && result.description === entry.description && result.role === entry.role,
                "The educational lookup failed for " + part.definition.id)
            check(entry.role.length > 0 && entry.role.length <= 100, "The card summary is too long for " + part.definition.id)
        }
        if (view === "card" || view === "detached-card") {
            const part = parts.find(part => part.definition.typeId === target && part.definition.selectable)
            check(part, "Card target was unavailable for " + target)
            if (view === "detached-card") {
                check(workspace.extract(part.definition.id), "The card fixture could not detach the assembly.")
                part.object.getTransform().setWorldPosition(workspace.camera.screenSpaceToWorldSpace(new vec2(0.22, 0.43), 94))
            }
            check(workspace.select(part.definition.id).ok, "Card selection failed for " + target)
            await sleep(850)
            check(spatial.feedback.cardVisible, "The selected anatomy card is unavailable.")
            check(spatial.displayedCardText === knowledgeFor(target, specimen)!.role, "The card did not show the complete summary.")
            const actions = findSceneObjectByName("Card Actions")
            check(actions && actions.getChildrenCount() === 2 && actions.getChild(0).name === "Pin" && actions.getChild(1).name === "Dismiss",
                "The card must have only Pin and Dismiss actions.")
            return
        }
        const inspect = (operation: string, phrase: string, settings: Record<string, unknown> = {}) =>
            voice.execute("inspect_instance", { operation, explicit_request: "yes", ...settings }, phrase)
        if (specimen === "red-blood-cell") {
            workspace.select("red-blood-cell:membrane")
            check(!inspect("guided_inspection", "Let me inspect this organelle.").ok, "Unsupported membrane inspection succeeded.")
            check(!inspect("extract", "Take out a mitochondrion.", { anatomy_type_id: "mitochondrion" }).ok,
                "Mature red cell offered a mitochondrion.")
            return
        }
        const type = ({ "plant-cell": "chloroplast", cyanobacterium: "nucleoid", neuron: "nucleus",
            neutrophil: "granule", "sperm-cell": "acrosome" } as Record<string, string>)[specimen] ?? "mitochondrion"
        const recording = view === "recording"
        const combinedTarget = view === "combined" || recording
            ? parts.find(part => part.definition.typeId === type && part.definition.extractable) : null
        if (combinedTarget) {
            check(workspace.select(combinedTarget.definition.id).ok, "Could not select the assembly before the combined flow.")
            await sleep(500)
            check(spatial.feedback.cardVisible, "The source-grounded card did not open before extraction.")
        }
        if (view === "locked") {
            workspace.setWorkspaceLocked(true)
            await sleep(1150)
            check(workspace.workspaceLocked, "Workspace Lock did not start.")
        }
        check(!inspect("guided_inspection", "What does this do?", { anatomy_type_id: type }).ok, "A biological question moved anatomy.")
        check(!inspect("guided_inspection", "Let me inspect this.", { magnification: Infinity }).ok, "Unbounded magnitude accepted.")
        const idleFrames: number[] = []
        if (view === "motion" || view === "combined") {
            for (let frame = 0; frame < 36; frame++) {
                await nextFrame()
                idleFrames.push(getDeltaTime() * 1000)
            }
        }
        if (recording) await sleep(4200)
        const requestedAt = Date.now()
        const result = inspect("guided_inspection", "Take out " + (combinedTarget ? "this " : "a ") + type
            + ", make it bigger, and rotate it 360 degrees.", {
            anatomy_type_id: type, angle_degrees: 360,
        })
        const toolApplicationMs = Date.now() - requestedAt
        check(result.ok && result.status === "positioning" && typeof result.instanceId === "string",
            "Guided inspection did not start: " + JSON.stringify(result))
        const id = result.instanceId
        check(!combinedTarget || combinedTarget.definition.id === id, "The combined flow ignored the selected assembly.")
        const part = workspace.resolveInstance(id)!
        const transform = part.object.getTransform()
        const pivot = anatomyBounds(part).center
        check(workspace.isExtracted(id), "The actual assembly did not detach.")
        const unrelated = parts.find(part => part.definition.id !== id && part.definition.typeId === type)!
        const unrelatedTransform = unrelated?.object.getTransform()
        const unrelatedStart = unrelatedTransform?.getLocalPosition()
        check(voice.execute("get_anatomy_info", { reference: "inspection" }, "What does this do?").instanceId === id,
            "Educational follow-up was not grounded in the moving assembly.")
        if (view === "detached" || view === "locked") {
            await sleep(1100)
            check(workspace.automaticInspection?.status === "rotating", "Motion did not start after placement.")
            console.log("[MICROSCAPE Inspection] " + JSON.stringify(workspace.automaticInspection))
            return
        }
        while (workspace.automaticInspection?.status === "positioning") await nextFrame()
        const center = transform.getWorldTransform().multiplyPoint(pivot)
        const start = getTime()
        let prior = transform.getLocalRotation()
        let degrees = 0
        let maxStep = 0
        let drift = 0
        const rotatingFrames: number[] = []
        const startScale = transform.getWorldScale()
        let scaleDrift = 0
        while (workspace.automaticInspection?.status === "rotating" && getTime() - start < 27) {
            await nextFrame()
            rotatingFrames.push(getDeltaTime() * 1000)
            const rotation = transform.getLocalRotation()
            const step = Math.acos(Math.min(1, Math.abs(prior.dot(rotation)))) * 360 / Math.PI
            maxStep = Math.max(maxStep, step)
            degrees += step
            prior = rotation
            drift = Math.max(drift, transform.getWorldTransform().multiplyPoint(pivot).distance(center))
            scaleDrift = Math.max(scaleDrift, startScale.distance(transform.getWorldScale()))
        }
        const final = workspace.automaticInspection
        const seconds = getTime() - start
        check(final?.status === "completed" && Math.abs(final.degrees - 360) < 0.01 && Math.abs(degrees - 360) < 4,
            "The actual incremental rotation did not complete a revolution.")
        check(final.speedDegreesPerSecond === 90 && seconds >= 3.85 && seconds <= 4.6,
            "The default full revolution took " + seconds.toFixed(2) + " seconds.")
        console.log("[MICROSCAPE Inspection] " + JSON.stringify({ specimen, id, degrees, maxStep, drift, seconds,
            magnification: final.magnification, scaleDrift, toolApplicationMs,
            idleFrames: frameStats(idleFrames), rotatingFrames: frameStats(rotatingFrames) }))
        check(drift < 0.025 && scaleDrift / startScale.length < 0.0001
            && (!unrelatedStart || unrelatedTransform!.getLocalPosition().distance(unrelatedStart) < 0.001),
            "Rotation drifted or moved unrelated anatomy.")
        if (recording) {
            await sleep(350)
            const restore = voice.execute("restore_instance", { reference: "inspection", explicit_request: "yes" }, "Put it back.")
            check(restore.ok, "The recording scenario could not restore the assembly.")
            await sleep(900)
            check(voice.restorationResult(id)?.ok, "The recording scenario did not verify the native pose.")
            return
        }
        check(inspect("rotate_continuously", "Keep spinning this.").ok, "Continuous spin did not start.")
        await sleep(250)
        const beforeReverse = transform.getLocalRotation()
        check(inspect("adjust_rotation", "Reverse it and go slower.", { speed_degrees_per_second: 12, rotation_direction: "reverse" }).ok,
            "Rotation direction or speed adjustment failed.")
        check(Math.abs(beforeReverse.dot(transform.getLocalRotation())) > 0.99999, "Adjustment caused an immediate jump.")
        await sleep(250)
        check(inspect("stop_rotation", "Stop spinning.").ok, "Voice tool stop failed.")
        const stoppedAt = transform.getLocalRotation()
        await sleep(260)
        check(Math.abs(stoppedAt.dot(transform.getLocalRotation())) > 0.99999 && workspace.isExtracted(id), "Stop did not preserve the pose.")
        check(!spatial.feedback.cardVisible || (spatial.feedback.cardPlacement?.anatomy ?? 0) <= 0.04,
            "The card covered the stopped assembly.")
        if (view === "stopped") return
        check(inspect("resize", "Make this smaller.", { magnification: 0.8, scale_mode: "relative" }).ok,
            "Relative resizing of detached anatomy failed.")
        await sleep(520)
        check(Math.abs(transform.getWorldScale().x / startScale.x - Math.max(0.8, 0.55 / final.magnification)) < 0.015,
            "The resized organelle did not reach the requested ratio.")
        workspace.setWorkspaceLocked(true)
        check(inspect("rotate_once", "Rotate this one.", { angle_degrees: 30 }).ok, "Short rotation could not start with Workspace Lock.")
        await sleep(200)
        check(workspace.beginManipulation(id, "anatomy"), "Could not start a manual grab.")
        check(workspace.automaticInspection?.status === "stopped" && !inspect("rotate_once", "Rotate this one.").ok,
            "Manual manipulation did not override the animation.")
        workspace.endManipulation(id)
        workspace.setWorkspaceLocked(false)
        current = false
        check(inspect("rotate_once", "Rotate this one.").code === "stale_session", "A stale voice tool could start rotation.")
        check(workspace.beginManipulation(id, "anatomy"), "An ended session prevented offline manual interaction.")
        workspace.endManipulation(id)
        current = true
        if (unrelated) check(workspace.extract(unrelated.definition.id), "Second assembly could not detach.")
        const otherPosition = unrelatedTransform?.getWorldPosition()
        check(inspect("rotate_continuously", "Keep rotating this.").ok, "Could not start motion before restoration.")
        const restore = voice.execute("restore_instance", { reference: "inspection", explicit_request: "yes" }, "Put it back.")
        check(restore.ok, "Restoration could not start: " + JSON.stringify(restore))
        check(!workspace.rotatingInspectionId, "Restore did not cancel automatic motion.")
        await sleep(500)
        check(voice.restorationResult(id)?.ok && workspace.restorationState(id) === "restored",
            "Restore missed the native parent or local transform.")
        check(!otherPosition || workspace.isExtracted(unrelated.definition.id)
            && unrelatedTransform!.getWorldPosition().distance(otherPosition) < 0.001,
            "Restoring one assembly moved a different detached assembly.")
        console.log("[MICROSCAPE Inspection] " + JSON.stringify({ specimen, id, restoration: "native_pose_verified" }))
        if (view === "restored") return
        if (unrelated) {
            if (specimen === "animal-cell") {
                const pending = inspect("extract", "Take out that orange thing.", { color: "orange" })
                check(pending.ok && pending.confirmationRequired && !workspace.isExtracted(pending.instanceId as string),
                    "An ambiguous request moved anatomy before confirmation.")
                const accepted = inspect("extract", "Yep.", { confirmation: "accept" })
                check(accepted.ok && accepted.instanceId === pending.instanceId && workspace.isExtracted(accepted.instanceId as string),
                    "The confirmed proposal did not detach the pending assembly.")
                check(workspace.restore(accepted.instanceId as string, false), "The confirmed extraction could not restore.")
            }
            check(workspace.extract(id), "Could not detach the first assembly for the batch.")
            check(!voice.execute("restore_instance", { scope: "all_extracted", explicit_request: "yes" }, "Put it back.").ok,
                "An individual restore utterance had an unintended batch effect.")
            const batch = voice.execute("restore_instance", { scope: "all_extracted", explicit_request: "yes" }, "Put all the detached parts back.")
            check(batch.ok && batch.restoreCount === 2, "An explicit batch could not start.")
            let outcome = voice.restorationResult(batch.instanceId as string)
            const end = getTime() + 3
            while (!outcome && getTime() < end) {
                await nextFrame()
                outcome = voice.restorationResult(batch.instanceId as string)
            }
            check(outcome?.ok && workspace.restorationState(id) === "restored"
                && workspace.restorationState(unrelated.definition.id) === "restored", "Batch did not verify both native poses.")
        }
        check(workspace.extract(id), "Could not detach for the specimen-switch check.")
        check(inspect("rotate_continuously", "Keep spinning this.").ok, "Could not start motion for the specimen-switch check.")
        await nextFrame()
        const saved = transform.getWorldRotation()
        for (const destination of [specimen === "plant-cell" ? "neuron" : "plant-cell", "red-blood-cell", specimen]) {
            gallery.openGallery()
            check(!workspace.rotatingInspectionId && gallery.selectGalleryEntry(destination), "Gallery did not end inspection safely.")
            gallery.enterWorkspace(false)
            await nextFrame()
            check(workspace.retainedSpecimenCount <= 2, "Inspection raised the native specimen cache limit.")
        }
        check(inspect("rotate_once", "Rotate this one.").code === "stale_specimen", "An obsolete tool could act in a new specimen revision.")
        const returned = workspace.resolveInstance(id)
        check(returned && workspace.isExtracted(id) && Math.abs(saved.dot(returned.object.getTransform().getWorldRotation())) > 0.99999,
            "The reconstruction did not preserve the last detached rotation.")
    }
}
