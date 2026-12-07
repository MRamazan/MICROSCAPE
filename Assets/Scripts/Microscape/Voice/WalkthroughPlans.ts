export interface TeachingStep {
    readonly id: string
    readonly types: readonly string[]
    readonly objective: string
}

const step = (id: string, type: string, objective: string): TeachingStep => ({ id, types: [type], objective })
const animal = [
    step("membrane", "plasma-membrane", "The membrane regulates exchange and detects signals. This overview connects systems that work in parallel."),
    step("cytoplasm", "cytoplasm", "The cytoplasm houses machinery and provides a setting for many reactions."),
    step("nucleus", "nucleus", "DNA stores instructions. Cells transcribe selected genes into RNA."),
    step("nucleolus", "nucleolus", "The nucleolus assembles ribosome subunits, preparing the machinery for translation."),
    step("ribosomes", "ribosome", "Ribosomes read messenger RNA to build proteins. Some work at the rough ER."),
    step("er", "endoplasmic-reticulum", "Rough ER receives many secreted and membrane proteins as they are made. Smooth ER helps make lipids."),
    step("golgi", "golgi-apparatus", "The Golgi modifies and sorts material from the ER for different destinations."),
    step("vesicles", "vesicle", "Vesicles carry cargo between compartments and to the cell surface."),
    step("mitochondria", "mitochondrion", "Mitochondria generate ATP that supports many of these activities."),
    step("scaffold", "cytoskeleton", "Cytoskeletal fibers support shape and provide tracks for transport."),
    step("centrioles", "centriole", "Centrioles are part of the centrosome, which helps organize microtubules."),
]
const photosynthesis = [
    step("capture-light", "chloroplast", "Light reactions in the thylakoid membranes use light and water to produce ATP and NADPH and release oxygen."),
    step("fix-carbon", "chloroplast", "In the surrounding stroma, the Calvin cycle uses ATP and NADPH to fix carbon dioxide into molecules used to make sugars."),
    step("use-sugar", "mitochondrion", "The cell can use sugars as fuel for respiration. Respiration is distinct from photosynthesis and helps supply ATP for cellular work."),
]
const signal = [
    step("receive", "dendrite", "Dendrites receive inputs that change the electrical state of the neuron."),
    step("integrate", "soma", "The cell body helps integrate inputs and supports the neuron's metabolism."),
    step("propagate", "axon", "An action potential usually starts near the beginning of the axon and propagates down it. The initial segment has no separate binding in this model."),
    step("insulate", "myelin", "On myelinated axons the signal is regenerated at gaps between insulating segments, speeding conduction."),
    step("transmit", "axon-terminal", "At a chemical synapse, the arriving signal triggers neurotransmitter release to a neighboring cell."),
]
const overviews: Record<string, readonly TeachingStep[]> = {
    "animal-cell": animal,
    "plant-cell": [
        step("wall", "cell-wall", "The wall supports the cell and resists internal pressure."),
        ...animal.slice(0, 2),
        step("vacuole", "central-vacuole", "Water in the vacuole helps maintain pressure against the wall. The membrane regulates exchange."),
        ...photosynthesis,
        ...animal.slice(2, 5),
        step("rough-er", "endoplasmic-reticulum", "Ribosomes on rough ER make many membrane and secreted proteins. The ER helps process them."),
        animal[6],
    ],
    cyanobacterium: [
        step("wall", "cell-wall", "The peptidoglycan wall supports the envelope, which also includes an outer membrane."),
        step("membrane", "plasma-membrane", "The inner boundary regulates exchange with the surroundings."),
        step("thylakoids", "thylakoid", "Internal thylakoids capture light. Cyanobacteria have no chloroplasts or mitochondria."),
        step("carbon", "cytoplasm", "Photosynthesis supplies energy for carbon fixation. The interior supports many metabolic reactions."),
        step("dna", "nucleoid", "DNA is concentrated in a nucleoid with no nuclear envelope."),
        step("proteins", "ribosome", "Ribosomes use RNA instructions to make proteins, including proteins that support metabolism."),
    ],
    neuron: [...signal,
        step("genes", "nucleus", "The nucleus holds the DNA used to make proteins that maintain the neuron."),
        animal[3],
        step("ion-boundary", "plasma-membrane", "Ion movement across the membrane underlies electrical signaling. The model separately groups the soma membrane."),
    ],
    neutrophil: [
        step("sense", "plasma-membrane", "Surface receptors detect signals and help guide the innate immune response."),
        step("respond", "cytoplasm", "The cytoplasm supports metabolism and the processes used to respond to microbes."),
        step("defend", "granule", "Granules contain defensive proteins and enzymes. The model groups the visible granules."),
        step("genes", "nucleus", "The connected lobes are one nucleus containing the cell's DNA."),
        step("metabolism", "mitochondrion", "Mitochondria have supporting roles. Mature neutrophils obtain most ATP through glycolysis."),
    ],
    "red-blood-cell": [
        step("shape", "plasma-membrane", "The flexible biconcave shape helps the cell exchange gases and pass through narrow vessels."),
        step("load", "cytoplasm", "In the lungs, hemoglobin in the cytoplasm binds oxygen. This region has no separate selectable highlight in this model."),
        step("deliver", "plasma-membrane", "In tissues, hemoglobin releases oxygen. Mature mammalian red cells lack a nucleus and mitochondria."),
    ],
    "sperm-cell": [
        step("genetic-cargo", "nucleus", "The condensed nucleus carries one set of chromosomes."),
        step("energy", "mitochondrial-sheath", "Mitochondria in the midpiece help supply energy for movement. Glycolysis also contributes."),
        step("movement", "flagellum", "The flagellum beats to propel the cell."),
        step("acrosome", "acrosome", "The cap at the head participates in interactions with the layers around the egg."),
    ],
}

export const walkthroughProcesses = ["overview", "protein-synthesis", "protein-secretion", "photosynthesis", "neuron-signal"] as const

export function walkthroughPlan(specimen: string, process: string): readonly TeachingStep[] | undefined {
    if (process === "overview") return overviews[specimen]
    if (process === "neuron-signal" && specimen === "neuron") return signal
    if (process === "photosynthesis" && specimen === "plant-cell") return photosynthesis
    if (process === "photosynthesis" && specimen === "cyanobacterium") return overviews.cyanobacterium.slice(2, 4)
    if (process === "protein-synthesis" && (specimen === "animal-cell" || specimen === "plant-cell")) {
        return [animal[2], animal[4]]
    }
    if (process === "protein-secretion" && (specimen === "animal-cell" || specimen === "plant-cell")) return [
        animal[2], animal[4], step("fold", "endoplasmic-reticulum", "A protein destined for secretion enters the ER during translation, where it folds and undergoes initial processing."),
        step("to-golgi", specimen === "animal-cell" ? "vesicle" : "endoplasmic-reticulum", "Transport vesicles bring cargo to the Golgi. This transport is an explanation of the pathway, with no separate plant vesicle target."),
        animal[6],
        step("to-surface", specimen === "animal-cell" ? "vesicle" : "golgi-apparatus",
            "After sorting, vesicles carrying secreted cargo travel toward the plasma membrane."),
        step("export", "plasma-membrane", "A secretory vesicle fuses with the plasma membrane and releases its cargo. Many other proteins stay inside the cell. ATP supports the pathway without carrying the protein."),
    ]
    return undefined
}
