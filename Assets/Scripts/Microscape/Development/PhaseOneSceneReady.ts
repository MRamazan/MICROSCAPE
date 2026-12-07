import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { findSceneObjectByName, nextFrame } from "Leaf.lspkg/Utils/common/Utils"
import { SpecimenWorkspace } from "../SpecimenWorkspace"
import { SpecimenGallery } from "../SpecimenGallery"

export function openWorkspaceForTest(): void {
    const gallery = findSceneObjectByName("Specimen Gallery")?.getComponent(SpecimenGallery.getTypeName()) as SpecimenGallery | null
    gallery?.enterWorkspace(false)
}

export function getWorkspace(): SpecimenWorkspace {
    openWorkspaceForTest()
    const object = findSceneObjectByName("MICROSCAPE Workspace")
    const workspace = object?.getComponent(SpecimenWorkspace.getTypeName()) as SpecimenWorkspace | null
    if (!workspace) {
        throw new Error("The MICROSCAPE workspace component is unavailable.")
    }
    return workspace
}

@component
export class PhaseOneSceneReady extends Scenario {
    async run(config?: ScenarioConfig): Promise<void> {
        await nextFrame()
        const workspace = getWorkspace()
        const issues = workspace.getBindingIssues()
        if (issues.length > 0) {
            throw new Error(issues.join(" | "))
        }
        if (workspace.getSceneContext()?.specimenId !== "animal-cell" || workspace.getAnatomicalInstances().length !== 15) {
            throw new Error("The animal cell did not initialize with 15 anatomical instances.")
        }
        if (config?.get("sample_preview_timing") === "true" && global.deviceInfoSystem.isEditor()) {
            const frameTimesMs: number[] = []
            for (let frame = 0; frame < 140; frame++) {
                await nextFrame()
                if (frame >= 20) {
                    frameTimesMs.push(getDeltaTime() * 1000)
                }
            }
            frameTimesMs.sort((first, second) => first - second)
            const metrics = {
                samples: frameTimesMs.length,
                medianMs: frameTimesMs[59],
                p95Ms: frameTimesMs[113],
                maxMs: frameTimesMs[119],
            }
            console.log(`[MICROSCAPE Phase 1] Preview frame intervals ${JSON.stringify(metrics)}`)
        }
    }
}
