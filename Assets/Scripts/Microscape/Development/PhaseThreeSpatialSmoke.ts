import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { readLocalPose } from "../AnatomicalRegistry"
import { SpatialInteraction } from "../SpatialInteraction"
import { VoiceTools } from "../Voice/VoiceTools"
import { getWorkspace } from "./PhaseOneSceneReady"

function assert(condition: unknown, message: string): void {
    if (!condition) throw new Error(message)
}

function sameRotation(first: quat, second: quat): boolean {
    return Math.abs(first.dot(second)) > 0.99995
}

@component
export class PhaseThreeSpatialSmoke extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const ai = new VoiceTools(workspace, () => true)
        const spatial = findSceneObjectByName("Spatial Controls")?.getComponent(SpatialInteraction.getTypeName()) as SpatialInteraction
        assert(spatial, "Spatial Interaction is missing.")
        const assemblyIds = workspace.getAnatomicalInstances().filter(part => part.definition.extractable).map(part => part.definition.id)
        assert(assemblyIds.length === 9, "Expected all nine manifest assembly permissions.")
        for (const id of assemblyIds) {
            const part = workspace.resolveInstance(id)!
            const before = part.object.getTransform()
            const worldPosition = before.getWorldPosition()
            const worldRotation = before.getWorldRotation()
            const worldScale = before.getWorldScale()
            assert(workspace.extract(id), "Could not extract " + id)
            assert(before.getWorldPosition().distance(worldPosition) < 0.003
                && sameRotation(before.getWorldRotation(), worldRotation)
                && before.getWorldScale().distance(worldScale) < 0.003, "Reparenting changed world pose: " + id)
            if (id === "nucleus" || id === "er") {
                const childId = id === "nucleus" ? "nucleolus" : "ribosomes_er"
                const child = workspace.resolveInstance(childId)!
                assert(child.object.getParent().isSame(part.object) && !workspace.extract(childId), "The anatomical child was detached.")
            }
        }

        const target = workspace.resolveInstance("mitochondrion_01")!
        const transform = target.object.getTransform()
        const second = workspace.resolveInstance("mitochondrion_02")!.object.getTransform()
        const secondPosition = second.getWorldPosition()
        const secondScale = second.getWorldScale()
        const secondRotation = second.getWorldRotation()
        transform.setWorldPosition(transform.getWorldPosition().add(new vec3(15, 2, 0)))
        transform.setWorldRotation(quat.fromEulerAngles(0.2, 0.7, 0))
        transform.setWorldScale(transform.getWorldScale().uniformScale(1.3))
        const fixed = transform.getWorldPosition()
        const fixedScale = transform.getWorldScale()
        const fixedRotation = transform.getWorldRotation()

        const cell = workspace.activeSpecimen.getTransform()
        cell.setLocalPosition(new vec3(7, 4, 3))
        cell.setLocalRotation(quat.fromEulerAngles(0.9, 0.43, 0.2))
        cell.setLocalScale(vec3.one().uniformScale(workspace.baseScale * 1.5))
        assert(transform.getWorldPosition().distance(fixed) < 0.003 && transform.getWorldScale().distance(fixedScale) < 0.003
            && sameRotation(transform.getWorldRotation(), fixedRotation)
            && second.getWorldPosition().distance(secondPosition) < 0.003
            && second.getWorldScale().distance(secondScale) < 0.003
            && sameRotation(second.getWorldRotation(), secondRotation), "Parent changes affected independent parts.")
        const goal = workspace.nativeWorldPose(target)
        const restoreArgs = { instance_id: target.definition.id, explicit_request: "yes" }
        assert(ai.execute("restore_instance", restoreArgs, "What does this do?").code === "explicit_request_required",
            "The AI could restore an organelle without explicit intent.")
        assert(ai.execute("restore_instance", restoreArgs, "Restore this organelle.").status === "restoration_started",
            "The validated AI restore did not start the animation.")
        await sleep(390)
        const pose = readLocalPose(transform)
        assert(target.object.getParent().isSame(target.nativeParent) && pose.position.distance(target.nativePose.position) < 0.002
            && pose.scale.distance(target.nativePose.scale) < 0.002 && sameRotation(pose.rotation, target.nativePose.rotation)
            && transform.getWorldPosition().distance(goal.position) < 0.003, "Native pose was not restored against the transformed parent.")
        assert(second.getWorldPosition().distance(secondPosition) < 0.003, "Restoring one part moved another.")
        const head = workspace.camera.getSceneObject().getTransform().getWorldTransform()
        const probeId = "mitochondrion_02"
        second.setWorldPosition(head.multiplyPoint(new vec3(170, 0, -90)))
        assert(ai.execute("locate_instance", { instance_id: probeId, explicit_request: "yes" }).status === "locator_active",
            "The validated Locate action did not accept an extracted target.")
        await nextFrame()
        assert(spatial.feedback.locatorVisible && spatial.feedback.locatorText.includes("›"), "The edge locator did not point right.")
        const behind = head.multiplyPoint(new vec3(-60, 5, 65))
        second.setWorldPosition(behind)
        await nextFrame()
        assert(spatial.feedback.locatorVisible && spatial.feedback.locatorText.includes("Behind"), "Behind-camera target was not identified.")
        assert(second.getWorldPosition().distance(behind) < 0.002, "Locate moved an organelle.")
        workspace.locate(null)
        await nextFrame()
        assert(!spatial.feedback.locatorVisible, "Cancellation left a visible locator.")
        second.setWorldPosition(head.multiplyPoint(new vec3(1, 0, -92)))
        assert(workspace.locate(probeId), "Locator failed to start again.")
        await nextFrame()
        await nextFrame()
        assert(spatial.feedback.acquired && !spatial.feedback.locatorVisible, "Visible target acquisition did not replace the edge cue.")
        assert(workspace.restore(probeId, false) && !workspace.locatorTargetId, "Restoration did not clear the locator.")
        for (const id of assemblyIds) if (workspace.isExtracted(id)) assert(workspace.restore(id, false), "Restore failed: " + id)
        assert(workspace.resetPose() && workspace.getAnatomicalInstances().length === 15 && !workspace.interaction.extractedIds.length,
            "Reset left duplicate or detached anatomy.")
        assert(workspace.select("mitochondrion_01").ok, "Selection failed.")
        const selectedFacts = ai.execute("get_anatomy_info", { reference: "selection", topic: "cristae" })
        assert(selectedFacts.ok && selectedFacts.instanceId === "mitochondrion_01",
            "The AI facts tool ignored the current manual selection.")
        workspace.setHovered("mitochondrion_03")
        await nextFrame()
        assert(spatial.feedback.cardVisible && spatial.feedback.cardText === "Mitochondrion"
            && workspace.interaction.selectedId === "mitochondrion_01", "Hover erased selection or card.")
        assert(workspace.beginManipulation("mitochondrion_01", "anatomy"), "Could not lock selection target.")
        await nextFrame()
        assert(!spatial.feedback.cardVisible && !workspace.beginManipulation("cell", "move"), "Manipulation was not exclusive.")
        assert(ai.execute("highlight_instance", { instance_id: "golgi", intent: "show" }).code === "manual_manipulation",
            "A concurrent AI mutation was allowed.")
        workspace.endManipulation("mitochondrion_01")
        spatial.toggleCardPin()
        await sleep(10200)
        assert(spatial.feedback.cardVisible && spatial.feedback.pinned, "Pinned information did not survive inactivity.")
        spatial.dismissCard()
        await nextFrame()
        assert(!spatial.feedback.cardVisible, "Dismiss did not hide the card.")
        assert(workspace.propose("nucleus").ok, "Could not propose a target.")
        await nextFrame()
        assert(!spatial.feedback.cardVisible, "An unresolved proposal opened the card.")
        assert(ai.execute("highlight_instance", { intent: "confirm" }).ok, "Could not confirm proposal.")
        await nextFrame()
        assert(spatial.feedback.cardVisible && spatial.feedback.cardText === "Nucleus", "Confirmed selection did not replace the card.")
        await sleep(10200)
        assert(!spatial.feedback.cardVisible, "An inactive card did not fade.")
        workspace.clearHighlight()
        console.log("[MICROSCAPE Phase 3] Nine native assemblies, exact restoration, isolation, locator, card and locking verified via runtime commands.")
    }
}
