import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { readLocalPose } from "../AnatomicalRegistry"
import { SpecimenGallery } from "../SpecimenGallery"
import { WorkspaceFraming, framingMotion } from "../WorkspaceFraming"
import { getWorkspace } from "./PhaseOneSceneReady"

function assert(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message)
}

@component
export class PhaseFiveTwoFramingSmoke extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const root = workspace.getSceneObject().getTransform()
        const initial = root.getWorldPosition()
        assert(!workspace.workspaceLocked, "World Anchored must be the default.")
        const first = "mitochondrion_01"
        const second = "mitochondrion_02"
        assert(workspace.extract(first) && workspace.extract(second) && workspace.select(first).ok, "Could not prepare independent anatomy.")
        const firstPart = workspace.resolveInstance(first)!
        const secondPart = workspace.resolveInstance(second)!
        const firstNative = readLocalPose(firstPart.object.getTransform())
        const secondNative = readLocalPose(secondPart.object.getTransform())

        workspace.setWorkspaceLocked(true)
        assert(workspace.workspaceLocked && workspace.interaction.selectedId === first, "Lock did not preserve selection.")
        await sleep(1050)
        const gallery = findSceneObjectByName("Specimen Gallery")?.getComponent(SpecimenGallery.getTypeName())
        assert(gallery, "Gallery not available.")
        gallery.openGallery()
        const beforeGallery = root.getWorldPosition()
        await sleep(180)
        assert(root.getWorldPosition().distance(beforeGallery) < 0.001, "The hidden workspace moved while in the gallery.")
        gallery.enterWorkspace(false)
        assert(workspace.workspaceLocked && workspace.isExtracted(first) && workspace.isExtracted(second), "Gallery lost workspace state.")
        workspace.setWorkspaceLocked(false)

        const view = global.scene.createSceneObject("Framing Test View")
        const camera = view.createComponent("Component.Camera") as Camera
        camera.enabled = false
        const observer = view.getTransform()
        observer.setWorldPosition(root.getWorldPosition().add(new vec3(0, 17, 100)))
        const framing = new WorkspaceFraming(root, camera, () => ({ center: vec3.zero(), distanceCm: 96 }))
        const step = 1 / 60
        let now = 0
        let maxXZ = 0
        let maxY = 0
        let maxYaw = 0
        const advance = (frames: number, suspended = false) => {
            for (let index = 0; index < frames; index++) {
                now += step
                const old = root.getWorldPosition()
                const heading = root.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
                framing.update(now, step, suspended)
                const delta = root.getWorldPosition().sub(old)
                const nextHeading = root.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
                maxXZ = Math.max(maxXZ, Math.hypot(delta.x, delta.z) / step)
                maxY = Math.max(maxY, Math.abs(delta.y) / step)
                const cross = heading.x * nextHeading.z - heading.z * nextHeading.x
                maxYaw = Math.max(maxYaw, Math.abs(Math.atan2(cross, heading.dot(nextHeading))) / step)
            }
        }
        try {
            framing.setLocked(true)
            advance(140)
            const reference = root.getWorldPosition()
            observer.setWorldRotation(quat.fromEulerAngles(0.06, 0.09, 0.15))
            observer.setWorldPosition(observer.getWorldPosition().add(new vec3(3, 2, 0)))
            advance(60)
            assert(root.getWorldPosition().distance(reference) < 0.01, "Small head motion moved the frame.")
            observer.setWorldRotation(quat.fromEulerAngles(-0.27, 0.66, 0.35))
            assert(workspace.beginManipulation(first, "anatomy"), "Could not acquire deterministic grab lock.")
            advance(35, workspace.interaction.manipulation !== null)
            assert(root.getWorldPosition().distance(reference) < 0.01, "The frame followed during a grab.")
            workspace.endManipulation(first, false)
            advance(230)
            const travel = root.getWorldPosition().distance(reference)
            const up = root.getWorldRotation().multiplyVec3(new vec3(0, 1, 0))
            assert(travel > 30 && up.distance(new vec3(0, 1, 0)) < 0.001, "Large view turn did not follow upright.")
            assert(maxXZ < framingMotion.speedCmPerSecond + 0.2 && maxY < framingMotion.verticalSpeedCmPerSecond + 0.2
                && maxYaw < framingMotion.yawRadiansPerSecond + 0.01, "Follow motion exceeded its speed bound.")
            const cell = workspace.activeSpecimen.getTransform()
            cell.setLocalPosition(new vec3(5, 2, -2))
            cell.setLocalRotation(quat.fromEulerAngles(1.1, -0.2, 0.3))
            cell.setLocalScale(vec3.one().uniformScale(workspace.baseScale * 1.5))
            const checkIndependent = () => {
                const a = readLocalPose(firstPart.object.getTransform())
                const b = readLocalPose(secondPart.object.getTransform())
                return a.position.distance(firstNative.position) < 0.001 && b.position.distance(secondNative.position) < 0.001
                    && a.scale.distance(firstNative.scale) < 0.001 && b.scale.distance(secondNative.scale) < 0.001
                    && Math.abs(Math.abs(a.rotation.dot(firstNative.rotation)) - 1) < 0.001
                    && Math.abs(Math.abs(b.rotation.dot(secondNative.rotation)) - 1) < 0.001
            }
            assert(checkIndependent(), "A parent specimen edit changed extracted anatomy.")
            const beforeRecenter = root.getWorldPosition()
            observer.setWorldPosition(observer.getWorldPosition().add(new vec3(16, 0, 0)))
            framing.recenter()
            advance(170)
            const recenterTravel = root.getWorldPosition().distance(beforeRecenter)
            assert(recenterTravel > 14 && checkIndependent() && Math.abs(cell.getLocalScale().x / workspace.baseScale - 1.5) < 0.001,
                "Recenter changed anatomy or failed to move the frame.")
            const beforeUnlock = root.getWorldPosition()
            const beforeRotation = root.getWorldRotation()
            framing.setLocked(false)
            observer.setWorldRotation(quat.fromEulerAngles(0, 1.4, 0))
            advance(120)
            const unlockError = root.getWorldPosition().distance(beforeUnlock)
            assert(unlockError < 0.001 && Math.abs(root.getWorldRotation().dot(beforeRotation)) > 0.99999, "Unlock did not preserve the current world pose.")
            assert(workspace.getSceneContext()?.instances.some(instance => instance.id === first), "The spatial context lost a framed object.")
            assert(workspace.restore(first), "Restore failed after following.")
            await sleep(410)
            assert(workspace.restorationState(first) === "restored" && workspace.isExtracted(second), "Restore did not recover the native pose and preserve the other part.")
            console.log("[MICROSCAPE Framing audit] " + JSON.stringify({ initial, travelCm: travel,
                recenterTravelCm: recenterTravel, unlockErrorCm: unlockError, maxXZCmPerSecond: maxXZ,
                maxYCmPerSecond: maxY, maxYawDegreesPerSecond: maxYaw * 180 / Math.PI, independent: true, exactRestore: true }))
        } finally {
            view.destroy()
        }
    }
}
