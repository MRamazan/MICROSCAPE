import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils"
import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button"
import { SpecimenGallery } from "../SpecimenGallery"

function requireCheck(passes: unknown, message: string): asserts passes {
    if (!passes) throw new Error(message)
}

@component
export class PhaseFiveGallerySmoke extends Scenario {
    async run(): Promise<void> {
        await nextFrame()
        await nextFrame()
        const galleryObject = findSceneObjectByName("Specimen Gallery")
        const gallery = galleryObject?.getComponent(SpecimenGallery.getTypeName())
        const stage = findSceneObjectByName("Gallery Stage")
        const entry = findSceneObjectByName("Open Workspace")
        const back = findSceneObjectByName("Gallery Return")
        const miniature = findSceneObjectByName("Animal cell miniature")
        requireCheck(gallery && stage && back && miniature && entry?.getComponent(Button.getTypeName()),
            "The authored gallery, optimized miniature or UIKit launch control was unavailable.")
        const workspace = gallery.workspace
        requireCheck(gallery.galleryVisible && stage.enabled && !workspace.activeSpecimen.enabled
            && miniature.getChildrenCount() === 1 && !back.enabled, "Gallery did not launch with a single selectable animal cell.")
        const cell = workspace.activeSpecimen.getTransform()
        const cellPosition = cell.getWorldPosition()
        const cellRotation = cell.getWorldRotation()
        const cellScale = cell.getWorldScale()

        gallery.enterWorkspace()
        requireCheck(workspace.activeSpecimen.enabled && !gallery.galleryVisible && back.enabled && gallery.transitionActive,
            "Workspace input did not become available as the gallery departed.")
        await sleep(240)
        requireCheck(!stage.enabled && !gallery.transitionActive, "The departing gallery stayed active.")
        requireCheck(workspace.extract("mitochondrion_01"), "Could not prepare the independent organelle.")
        const part = workspace.resolveInstance("mitochondrion_01")!.object.getTransform()
        const partPosition = part.getWorldPosition()
        const partRotation = part.getWorldRotation()
        const partScale = part.getWorldScale()
        gallery.openGallery()
        await sleep(620)
        requireCheck(gallery.galleryVisible && stage.enabled && !workspace.activeSpecimen.enabled
            && !workspace.extractedAnatomy.enabled && !back.enabled, "The gallery could not reopen cleanly.")
        gallery.enterWorkspace(false)
        requireCheck(!stage.enabled && workspace.extractedAnatomy.enabled && workspace.isExtracted("mitochondrion_01")
            && part.getWorldPosition().distance(partPosition) < 0.001
            && part.getWorldScale().distance(partScale) < 0.001
            && Math.abs(part.getWorldRotation().dot(partRotation)) > 0.99995,
            "Gallery navigation displaced the independent organelle.")
        requireCheck(cell.getWorldPosition().distance(cellPosition) < 0.001
            && cell.getWorldScale().distance(cellScale) < 0.001
            && Math.abs(cell.getWorldRotation().dot(cellRotation)) > 0.99995,
            "Gallery navigation displaced the registered cell.")
        requireCheck(workspace.restore("mitochondrion_01", false), "The gallery test could not restore its organelle.")
        console.log("[MICROSCAPE Phase 5] Gallery startup, UIKit launch binding, transitions and preserved native poses passed.")
    }
}
