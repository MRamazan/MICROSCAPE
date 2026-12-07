import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils"
import { AnatomicalInstance, LocalPose, readLocalPose } from "../AnatomicalRegistry"
import { getWorkspace } from "./PhaseOneSceneReady"

const mitochondrialIds = [
    "mitochondrion_01",
    "mitochondrion_02",
    "mitochondrion_03",
    "mitochondrion_04",
]

function check(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error(message)
    }
}

function nearVector(actual: vec3, expected: vec3, tolerance = 0.0001): boolean {
    return actual.sub(expected).length <= tolerance
}

function samePose(actual: LocalPose, expected: LocalPose): boolean {
    const a = actual.rotation
    const b = expected.rotation
    const alignment = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
    return nearVector(actual.position, expected.position)
        && nearVector(actual.scale, expected.scale)
        && Math.abs(1 - Math.abs(alignment)) <= 0.0001
}

function restoreLocalPose(transform: Transform, pose: LocalPose): void {
    transform.setLocalPosition(pose.position)
    transform.setLocalRotation(pose.rotation)
    transform.setLocalScale(pose.scale)
}

function assertNativeMaterials(instance: AnatomicalInstance): void {
    for (const { visual, materials } of instance.surfaces) {
        check(visual.getMaterialsCount() === materials.length, `${instance.definition.id} changed material slot count.`)
        check(materials.every((material, index) => visual.getMaterial(index).isSame(material)),
            `${instance.definition.id} no longer uses its imported materials.`)
    }
}

@component
export class PhaseOneAnatomySmoke extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const instances = workspace.getAnatomicalInstances()
        const initialContext = workspace.getSceneContext()
        check(!!initialContext, "Expected a current scene context.")
        check(workspace.getBindingIssues().length === 0, workspace.getBindingIssues().join(" | "))
        check(instances.length === 15, "Expected 15 bound anatomical instances.")
        check(instances.filter(instance => instance.definition.selectable).length === 14, "Expected 14 selectable instances.")
        check(instances.filter(instance => instance.definition.extractable).length === 9, "Expected nine extractable assemblies.")
        check(workspace.resolveInstance("nucleolus")?.nativeParent.isSame(workspace.resolveInstance("nucleus")?.object) === true,
            "The nucleus must own the nucleolus.")
        check(workspace.resolveInstance("ribosomes_er")?.nativeParent.isSame(workspace.resolveInstance("er")?.object) === true,
            "The endoplasmic reticulum must own its attached ribosomes.")
        check(!workspace.highlightInstance("unknown").ok && !workspace.highlightInstance("cytoplasm").ok,
            "Highlight must reject unknown and nonselectable instances.")

        const mitochondria = mitochondrialIds.map(id => workspace.resolveInstance(id))
        check(mitochondria.every(instance => instance?.definition.typeId === "mitochondrion"), "Expected four mitochondrial bindings.")
        const target = workspace.resolveInstance("mitochondrion_03")
        if (!target) {
            throw new Error("The extraction smoke test target is unavailable.")
        }

        const inventory = instances.map(({ definition, nativeParent, nativePose, surfaces }) => {
            const triangles = surfaces.reduce((sum, { visual }) => sum + visual.mesh.getIndexBuffer().length / 3, 0)
            check(triangles === definition.sourceTriangles,
                `${definition.id} has ${triangles} rendered triangles, expected ${definition.sourceTriangles}.`)
            const materialNames = surfaces.flatMap(surface => surface.materials.map(material => material.name))
            const importedNames = materialNames.map(name => name.replace(/^Materials\//, ""))
            check(importedNames.sort().join("|") === [...definition.materialNames].sort().join("|"),
                `${definition.id} materials differ: ${materialNames.join(", ")}.`)
            const { position, rotation, scale } = nativePose
            return {
                id: definition.id,
                parent: nativeParent.name,
                position: [position.x, position.y, position.z],
                rotation: [rotation.x, rotation.y, rotation.z, rotation.w],
                scale: [scale.x, scale.y, scale.z],
                meshes: surfaces.map(surface => surface.meshName),
                materialNames,
                triangles,
            }
        })
        const positions = instances.map(instance => instance.object.getTransform().getWorldPosition())
        const originals = target.surfaces.map(surface => surface.materials[0])
        for (const mitochondrion of mitochondria) {
            check(mitochondrion !== null && mitochondrion.surfaces.length === originals.length
                && mitochondrion.surfaces.every((surface, index) => surface.materials[0].isSame(originals[index])),
                "Expected each mitochondrion to start with the same two shared materials.")
        }

        for (const id of mitochondrialIds) {
            check(workspace.highlightInstance(id).ok, `Could not highlight ${id}.`)
            check(workspace.getSceneContext()?.highlightedInstanceId === id, `Context did not record the ${id} highlight.`)
            for (const instance of instances) {
                assertNativeMaterials(instance)
                check(workspace.hasHighlightPresentation(instance.definition.id) === (instance.definition.id === id),
                    `${id} did not isolate its focus marker from ${instance.definition.id}.`)
            }
            // Check one explicit clear, then exercise switching directly between two highlights.
            if (id === mitochondrialIds[0]) {
                check(workspace.clearHighlight().ok, "Could not clear the first highlight.")
                instances.forEach(assertNativeMaterials)
            }
        }
        check(workspace.clearHighlight().ok, "Could not clear the final highlight.")
        instances.forEach(assertNativeMaterials)
        check(mitochondrialIds.every(id => !workspace.hasHighlightPresentation(id)), "A focus marker remained after clearing.")

        const transform = target.object.getTransform()
        const specimen = workspace.activeSpecimen.getTransform()
        const specimenPose = readLocalPose(specimen)
        const view = config?.get("view") ?? "restored"
        const inspectionOffset = workspace.getSceneObject().getTransform().getWorldRotation().multiplyVec3(new vec3(22, 4, 8))
        let restoredPositionErrorCm = 0
        try {
            target.object.setParentPreserveWorldTransform(workspace.extractedAnatomy)
            transform.setWorldPosition(transform.getWorldPosition().add(inspectionOffset))
            const inspectionPosition = transform.getWorldPosition()
            check(target.object.getParent()?.isSame(workspace.extractedAnatomy) === true, "Extracted target has the wrong parent.")
            check(inspectionPosition.sub(positions[instances.indexOf(target)]).length > 20, "Extracted mitochondrion did not move.")
            check(workspace.getSceneContext()?.instances.find(instance => instance.id === target.definition.id)?.atNativeParent === false,
                "Scene context did not reflect the changed parent.")
            instances.forEach((instance, index) => {
                if (instance !== target) {
                    check(nearVector(instance.object.getTransform().getWorldPosition(), positions[index]),
                        `${instance.definition.id} moved when one mitochondrion was extracted.`)
                }
            })

            specimen.setLocalPosition(specimenPose.position.add(new vec3(-5, 3, 2)))
            specimen.setLocalRotation(quat.fromEulerAngles(0.35, 0.28, 0.15))
            specimen.setLocalScale(specimenPose.scale.uniformScale(1.2))
            check(nearVector(transform.getWorldPosition(), inspectionPosition), "Changing the specimen moved the extracted mitochondrion.")
            const expected = target.nativeParent.getTransform().getWorldTransform().multiplyPoint(target.nativePose.position)
            target.object.setParent(target.nativeParent)
            restoreLocalPose(transform, target.nativePose)
            restoredPositionErrorCm = transform.getWorldPosition().sub(expected).length
            check(restoredPositionErrorCm <= 0.0001, "Restoration missed the transformed parent pose.")
            check(target.object.getParent()?.isSame(target.nativeParent) === true
                && samePose(readLocalPose(transform), target.nativePose), "The native hierarchy or local pose was not restored.")
        } finally {
            restoreLocalPose(specimen, specimenPose)
            target.object.setParent(target.nativeParent)
            restoreLocalPose(transform, target.nativePose)
        }
        instances.forEach((instance, index) => {
            check(nearVector(instance.object.getTransform().getWorldPosition(), positions[index]),
                `${instance.definition.id} did not return to the initial world position.`)
        })
        inventory.forEach(entry => console.log(`[MICROSCAPE Phase 1] Inventory ${JSON.stringify(entry)}`))
        console.log(`[MICROSCAPE Phase 1] Restored position error: ${restoredPositionErrorCm} cm`)

        // Optional editor-only evidence pose after the assertions and cleanup complete.
        if (global.deviceInfoSystem.isEditor() && view !== "restored") {
            if (view === "moved") {
                target.object.setParentPreserveWorldTransform(workspace.extractedAnatomy)
                transform.setWorldPosition(transform.getWorldPosition().add(inspectionOffset))
            } else {
                check(workspace.highlightInstance(view).ok, `Could not retain the evidence highlight for ${view}.`)
            }
        }
        await nextFrame()
    }
}
