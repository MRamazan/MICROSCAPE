import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import { PhaseTwoVoiceSmoke } from "./PhaseTwoVoiceSmoke"
import { PhaseTwoGatewayText } from "./PhaseTwoGatewayText"
import { VoiceSubtitlesSmoke } from "./VoiceSubtitlesSmoke"
import { PhaseThreeResolverSmoke } from "./PhaseThreeResolverSmoke"
import { PhaseThreeSpatialSmoke } from "./PhaseThreeSpatialSmoke"
import { PhaseFourCompanionSmoke } from "./PhaseFourCompanionSmoke"
import { PhaseFourGatewayText } from "./PhaseFourGatewayText"
import { PhaseFiveGallerySmoke } from "./PhaseFiveGallerySmoke"
import { PhaseFiveVisualFixture } from "./PhaseFiveVisualFixture"
import { PhaseFiveTwoCardLayout } from "./PhaseFiveTwoCardLayout"
import { PhaseFiveTwoFramingSmoke } from "./PhaseFiveTwoFramingSmoke"
import { PhaseSixSpecimens } from "./PhaseSixSpecimens"
import { PhaseSixCollection } from "./PhaseSixCollection"
import { GuidedInspectionSmoke } from "./GuidedInspectionSmoke"
import { CellularWalkthroughSmoke } from "./CellularWalkthroughSmoke"

@component
export class PhaseTwoLeafIndex extends BaseScriptComponent {
    @scenariosIndex
    static scenarios: ScenarioMetadata[] = [
        { id: "cellular-walkthrough-smoke", typename: CellularWalkthroughSmoke.getTypeName() as ScenarioMetadata["typename"],
            parameters: { view: { type: "enum", default: "regression", options: ["regression", "intro", "group", "secretion"] } } },
        { id: "guided-inspection-smoke", typename: GuidedInspectionSmoke.getTypeName() as ScenarioMetadata["typename"],
            parameters: {
                view: { default: "motion", type: "enum", options: ["motion", "combined", "detached", "locked", "stopped",
                    "restored", "card", "detached-card", "recording"] },
                target: { default: "mitochondrion", type: "enum", options: ["mitochondrion", "nucleus", "chloroplast",
                    "central-vacuole", "nucleoid", "myelin", "dendrite", "granule", "plasma-membrane", "flagellum", "mitochondrial-sheath"] },
                specimen: { default: "animal-cell", type: "enum", options: ["animal-cell", "plant-cell",
                    "cyanobacterium", "neuron", "neutrophil", "red-blood-cell", "sperm-cell"] },
            } },
        { id: "phase06-1-collection", typename: PhaseSixCollection.getTypeName() as ScenarioMetadata["typename"],
            parameters: {
                view: { default: "roundtrip", type: "enum", options: ["roundtrip", "warm", "hero", "gallery", "card"] },
                specimen: { default: "animal-cell", type: "enum", options: ["animal-cell", "plant-cell",
                    "cyanobacterium", "neuron", "neutrophil", "red-blood-cell", "sperm-cell"] },
            } },
        { id: "phase06-specimens", typename: PhaseSixSpecimens.getTypeName() as ScenarioMetadata["typename"],
            parameters: { view: { default: "regression", type: "enum", options: ["regression", "gallery", "plant",
                "card", "extracted", "restored", "locked", "performance-plant", "performance-animal"] } } },
        { id: "phase05-2-framing-smoke", typename: PhaseFiveTwoFramingSmoke.getTypeName() as ScenarioMetadata["typename"] },
        {
            id: "phase05-2-card-layout", typename: PhaseFiveTwoCardLayout.getTypeName() as ScenarioMetadata["typename"],
            parameters: {
                view: { default: "upper-left", type: "enum", options: ["upper-left", "upper-right", "lower", "nucleus",
                    "edge", "extracted", "multiple", "rotated", "moved", "subtitles", "detached-subtitles", "tour-subtitles", "combined"] },
                magnification: { default: "1.0", type: "enum", options: ["0.5", "1.0", "1.5", "2.0"] },
                sample_preview_timing: { default: "false", type: "enum", options: ["false", "true"] },
            },
        },
        { id: "phase05-gallery-smoke", typename: PhaseFiveGallerySmoke.getTypeName() as ScenarioMetadata["typename"] },
        {
            id: "phase05-visual-fixture",
            typename: PhaseFiveVisualFixture.getTypeName() as ScenarioMetadata["typename"],
            parameters: {
                view: { default: "layout", type: "enum", options: ["layout", "card", "subtitles", "long-subtitles", "font-comparison", "extracted", "multiple", "locator", "restoration", "voice-state"] },
                voice_state: { default: "idle", type: "enum", options: ["idle", "connecting", "listening", "processing", "speaking", "unavailable"] },
                magnification: { default: "1.0", type: "enum", options: ["0.5", "1.0", "1.5", "2.0"] },
                text_audit: { default: "false", type: "enum", options: ["false", "true"] },
                locked: { default: "false", type: "enum", options: ["false", "true"] },
                timing: { default: "false", type: "enum", options: ["false", "true"] },
                orientation_change: { default: "false", type: "enum", options: ["false", "true"] },
            },
        },
        { id: "phase04-companion-smoke", typename: PhaseFourCompanionSmoke.getTypeName() as ScenarioMetadata["typename"] },
        { id: "phase04-gateway-text-live", typename: PhaseFourGatewayText.getTypeName() as ScenarioMetadata["typename"] },
        { id: "phase03-spatial-smoke", typename: PhaseThreeSpatialSmoke.getTypeName() as ScenarioMetadata["typename"] },
        { id: "phase03-resolver-smoke", typename: PhaseThreeResolverSmoke.getTypeName() as ScenarioMetadata["typename"] },
        {
            id: "phase02-voice-tools-smoke",
            typename: PhaseTwoVoiceSmoke.getTypeName() as ScenarioMetadata["typename"],
        },
        {
            id: "phase02-gateway-text-live",
            typename: PhaseTwoGatewayText.getTypeName() as ScenarioMetadata["typename"],
            parameters: { mode: { type: "enum", default: "highlight", options: ["highlight", "inspection", "inspection-walkthrough", "walkthrough"] } },
        },
        {
            id: "voice-subtitles-smoke",
            typename: VoiceSubtitlesSmoke.getTypeName() as ScenarioMetadata["typename"],
        },
    ]
}
