import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import { PhaseOneAnatomySmoke } from "./PhaseOneAnatomySmoke"
import { PhaseOneSceneReady } from "./PhaseOneSceneReady"

@component
export class PhaseOneLeafIndex extends BaseScriptComponent {
    @scenariosIndex
    static scenarios: ScenarioMetadata[] = [
        {
            id: "phase01-scene-ready",
            typename: PhaseOneSceneReady.getTypeName() as ScenarioMetadata["typename"],
            parameters: { sample_preview_timing: { default: "false", type: "enum", options: ["false", "true"] } },
        },
        {
            id: "phase01-anatomy-smoke",
            typename: PhaseOneAnatomySmoke.getTypeName() as ScenarioMetadata["typename"],
            parameters: {
                view: {
                    default: "restored",
                    type: "enum",
                    options: ["restored", "mitochondrion_01", "mitochondrion_02", "moved"],
                },
            },
        },
    ]
}
