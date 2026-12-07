// Teaching entries projected from source-assets/metadata/anatomy.json.
import { additionalKnowledge } from "../AdditionalSpecimens"
import { educationalDescription } from "./EducationalDescriptions"

export interface AnatomyKnowledge {
    readonly name: string
    readonly aliases: readonly string[]
    readonly role: string
    readonly shape: string
    readonly facts: readonly string[]
    readonly description?: string
    readonly classification?: string
}

export const knowledge = new Map<string, AnatomyKnowledge>(Object.entries({
    "plasma-membrane": {
        name: "Plasma membrane", aliases: ["cell membrane","outer membrane"],
        role: "Controls what enters and leaves the cell and helps the cell respond to signals.",
        shape: "A thin boundary shown as a rounded cutaway shell.",
        facts: ["The open edge and thickness are exaggerated so you can see inside."],
    },
    "cytoplasm": {
        name: "Cytoplasm", aliases: ["cell interior"],
        role: "Provides the environment where many cell processes take place.",
        shape: "A shallow blue cutaway surface representing the cell interior.",
        facts: ["In this model the blue mesh stands for the surrounding interior."],
    },
    "nucleus": {
        name: "Nucleus", aliases: ["cell nucleus"],
        role: "Holds most of the cell's DNA and helps control which genes are active.",
        shape: "A rounded purple compartment with an open cutaway and a dark sphere inside.",
        facts: ["The dark sphere represents the nucleolus."],
    },
    "nucleolus": {
        name: "Nucleolus", aliases: ["nuclear body"],
        role: "Helps assemble the parts that become ribosomes.",
        shape: "A dark violet sphere within the nucleus cutaway.",
        facts: ["The nucleolus has no membrane of its own."],
    },
    "endoplasmic-reticulum": {
        name: "Endoplasmic reticulum", aliases: ["ER","rough ER","smooth ER"],
        role: "Helps make and process proteins and lipids.",
        shape: "Folded purple sheets dotted with particles and adjoining rose-colored tubules.",
        facts: ["Rough ER has attached ribosomes. Smooth ER lacks them."],
    },
    "golgi-apparatus": {
        name: "Golgi apparatus", aliases: ["Golgi","Golgi body","Golgi complex"],
        role: "Modifies, sorts, and packages proteins and lipids for delivery.",
        shape: "Curved rose-colored stacks with small round vesicles.",
        facts: ["The flattened sacs in the stack are called cisternae."],
    },
    "mitochondrion": {
        name: "Mitochondrion", aliases: ["mitochondria","mitochondrial organelle"],
        role: "Makes ATP during respiration. Inner folds called cristae give ATP-making proteins more space.",
        shape: "An oval coral cutaway with a peach rim and repeated inner folds.",
        facts: ["The inner-membrane folds are called cristae. They increase the membrane's surface area.","The four examples are schematic and do not represent a typical count."],
    },
    "cytoskeleton": {
        name: "Cytoskeleton", aliases: ["cell scaffold","cytoskeletal fibers"],
        role: "Helps maintain cell shape and supports movement and transport inside the cell.",
        shape: "A loose network of fine pale-blue strands.",
        facts: [],
    },
    "vesicle": {
        name: "Vesicle", aliases: ["vesicles","membrane sac"],
        role: "Carries or stores material inside the cell.",
        shape: "Small rounded sacs shown as gold particles in the cytoplasm.",
        facts: [],
    },
    "ribosome": {
        name: "Ribosome", aliases: ["ribosomes","free ribosomes","ER-bound ribosomes"],
        role: "Reads messenger RNA to build proteins.",
        shape: "Tiny lavender particles shown free in the cytoplasm or attached to rough ER.",
        facts: ["The model exaggerates ribosome size. Some are free and some are bound to rough ER."],
    },
    "centriole": {
        name: "Centriole", aliases: ["centrioles","centriole pair"],
        role: "Helps the centrosome organize microtubules, including during cell division.",
        shape: "Two roughly perpendicular golden cylinders, each shown as a ring of tubes.",
        facts: ["This cell shows a pair of centrioles.","The tube bundles simplify the nine sets of microtubule triplets in each centriole."],
    },
    "cell-wall": {
        name: "Cell wall", aliases: ["cell walls", "rigid wall"],
        role: "Supports and protects the plant cell and helps it keep its shape.",
        shape: "A thick sage-colored outer boundary with an exposed cut edge.",
        facts: ["The cellulose-rich wall sits outside the plasma membrane and resists pressure from inside the cell."],
    },
    "chloroplast": {
        name: "Chloroplast", aliases: ["chloroplasts", "photosynthetic organelle", "chlorophyll"],
        role: "Uses light energy to make sugars. Stacked membranes inside capture the light.",
        shape: "An oval green cutaway with lighter green stacks inside.",
        facts: ["The inner stacks represent grana, which are stacks of thylakoid membranes.",
            "The substructures are part of the whole chloroplast in this model."],
    },
    "central-vacuole": {
        name: "Central vacuole", aliases: ["vacuole", "vacuoles", "water storage compartment"],
        role: "Stores water and helps keep the plant cell firm by pressing its contents against the wall.",
        shape: "A large blue-green compartment near the center of the cell.",
        facts: ["Its surrounding membrane is called the tonoplast. The model does not separate it as a selectable object."],
    },
}))

const plantDescriptions: Record<string, Partial<AnatomyKnowledge>> = {
    "plasma-membrane": { shape: "A thin olive-green cutaway layer just inside the cell wall." },
    cytoplasm: { shape: "The warm-green bed around the central vacuole and organelles.",
        facts: ["The colored bed represents the interior around the depicted compartments."] },
    "endoplasmic-reticulum": { role: "Ribosomes on rough ER make proteins. The ER helps process and transport them." },
    mitochondrion: { facts: ["The inner-membrane folds are called cristae. They increase the membrane's surface area.",
        "Plant cells use mitochondria for respiration as well as chloroplasts for photosynthesis. The two examples are illustrative."] },
    ribosome: { facts: ["The asset groups free and ER-bound particles together for inspection and restoration."] },
}

const classifications: Record<string, string> = {
    "plasma-membrane": "Cell boundary", "cell-wall": "Cell boundary", cytoplasm: "Cell interior",
    "cytoskeleton": "Cell framework", ribosome: "Protein assembly", vesicle: "Membrane sac",
    nucleolus: "Nuclear structure", nucleoid: "DNA region", thylakoid: "Photosynthetic membrane",
    dendrite: "Neuronal process", axon: "Neuronal process", "axon-terminal": "Neuronal ending",
    soma: "Neuronal cell body", myelin: "Axon insulation", granule: "Immune granule",
    flagellum: "Motile structure", "mitochondrial-sheath": "Midpiece assembly",
}

export function knowledgeFor(typeId: string, specimenId: string): AnatomyKnowledge | undefined {
    const entry = additionalKnowledge(specimenId, typeId) ?? knowledge.get(typeId)
    if (!entry) return undefined
    const plantDetails = specimenId === "plant-cell" ? plantDescriptions[typeId] : undefined
    return { ...entry, ...plantDetails, description: educationalDescription(specimenId, typeId),
        classification: classifications[typeId] ?? "Organelle" }
}

export const mitochondrialTerms = {
    atp: "ATP stands for adenosine triphosphate. Cells use it to transfer usable energy to processes that need it.",
    cristae: "Cristae are folds of the inner mitochondrial membrane. They increase the area available for ATP production.",
}
