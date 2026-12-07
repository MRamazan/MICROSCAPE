import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { findSceneObjectByName, nextFrame } from "Leaf.lspkg/Utils/common/Utils"
import { readLocalPose } from "../AnatomicalRegistry"
import { VoiceTools } from "../Voice/VoiceTools"
import { getWorkspace } from "./PhaseOneSceneReady"

function assert(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message)
}

@component
export class PhaseThreeResolverSmoke extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const tools = new VoiceTools(workspace, () => true)
        const camera = workspace.camera.getSceneObject().getTransform()
        const initialCamera = readLocalPose(camera)
        const position = workspace.activeSpecimen.getTransform()
        const measured: Record<string, string[]> = {}
        const testView = (key: string) => {
            const visible = workspace.getSceneContext()!.instances.filter(item =>
                item.typeId === "mitochondrion" && item.intersectsFrame && item.projectedCenter)
            assert(visible.length >= 2, "Too few visible candidates for " + key)
            const rankers = {
                left: (x: number) => x, right: (x: number) => -x, top: (_x: number, y: number) => y,
                bottom: (_x: number, y: number) => -y, center: (x: number, y: number) => Math.hypot(x - 0.5, y - 0.5),
            }
            measured[key] = []
            for (const [direction, score] of Object.entries(rankers)) {
                const expected = visible.slice().sort((a, b) => score(a.projectedCenter!.x, a.projectedCenter!.y)
                    - score(b.projectedCenter!.x, b.projectedCenter!.y) || a.id.localeCompare(b.id))
                const result = tools.execute("highlight_instance", { intent: "show", direction,
                    color: "orange", instance_id: expected[expected.length - 1]!.id })
                assert(result.ok && result.highlightedInstanceId === expected[0].id, "Unvalidated instance won " + direction + " in " + key)
                measured[key].push(direction + "=" + expected[0].id)
            }
            const inOrder = visible.slice().sort((a, b) => b.projectedCenter!.x - a.projectedCenter!.x)
            const guard = tools.execute("highlight_instance", { intent: "show", instance_id: inOrder[inOrder.length - 1]!.id },
                "Show me the mitochondrion on the right.")
            assert(guard.ok && guard.highlightedInstanceId === inOrder[0].id, "The spoken direction was not enforced.")
        }
        try {
            testView("starting_view")
            camera.setWorldPosition(camera.getWorldPosition().add(camera.getWorldRotation().multiplyVec3(new vec3(8, 2, 0))))
            testView("shifted_view")
            position.setLocalRotation(quat.fromEulerAngles(1.1, 0.48, 0.2))
            testView("rotated_cell")
            const id = "mitochondrion_01"
            assert(workspace.extract(id), "Could not prepare an extracted resolver target.")
            const move = workspace.resolveInstance(id)!.object.getTransform()
            move.setWorldPosition(camera.getWorldTransform().multiplyPoint(new vec3(1, 0, -92)))
            const detached = tools.execute("highlight_instance", { intent: "show", anatomy_type_id: "mitochondrion",
                direction: "nearest", attachment: "extracted" })
            assert(detached.ok && detached.highlightedInstanceId === id, "The extracted target did not resolve in current coordinates.")
            move.setWorldPosition(camera.getWorldTransform().multiplyPoint(new vec3(6, 0, 45)))
            const behind = tools.execute("highlight_instance", { intent: "show", anatomy_type_id: "mitochondrion",
                direction: "right", attachment: "extracted" })
            assert(behind.code === "no_candidate", "A behind-camera candidate satisfied a screen direction.")
            assert(workspace.restore(id, false), "Could not recover the extracted test target.")
            console.log("[MICROSCAPE Phase 3 Resolver] " + JSON.stringify(measured))
        } finally {
            camera.setLocalPosition(initialCamera.position)
            camera.setLocalRotation(initialCamera.rotation)
            workspace.resetPose()
            workspace.clearHighlight()
        }
        await nextFrame()
        const right = camera.getWorldRotation().multiplyVec3(new vec3(1, 0, 0))
        const points = ["Move Cell", "Rotate Cell", "Scale Cell"].map(name => {
            const target = findSceneObjectByName(name)!.getTransform().getWorldPosition()
            const from = workspace.camera.worldSpaceToScreenSpace(target)
            const to = workspace.camera.worldSpaceToScreenSpace(target.add(right.uniformScale(8)))
            return { name, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } }
        })
        console.log("[MICROSCAPE Phase 3 Mouse] " + JSON.stringify(points))
    }
}
