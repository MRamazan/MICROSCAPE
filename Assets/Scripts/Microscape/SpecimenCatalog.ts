// Semantic data from source-assets/metadata/specimens.json and instances.json.
import { additionalSpecimens } from "./AdditionalSpecimens"

export interface AnatomyDefinition {
    readonly id: string
    readonly typeId: string
    readonly name: string
    readonly nodeName: string
    readonly parentId: string | null
    readonly selectable: boolean
    readonly extractable: boolean
    readonly visualColor: string
    readonly materialNames: readonly string[]
    readonly sourceTriangles?: number
    readonly pickMesh?: boolean
    readonly enclosing?: boolean
}

export interface SpecimenDefinition {
    readonly id: string
    readonly name: string
    readonly galleryTitle?: string
    readonly classification: string
    readonly description: string
    readonly rootName: string
    readonly heroPrefabPath: string
    readonly galleryPrefabPath: string
    readonly boundaryId: string
    readonly displayWidthCm: number
    readonly presentationPitch: number
    readonly developmentOnly?: boolean
    readonly frameWholeAnatomy?: boolean
    readonly anatomy: readonly AnatomyDefinition[]
}

export const animalCell: SpecimenDefinition = {
    id: "animal-cell",
    name: "Animal cell",
    classification: "Eukaryotic animal cell",
    description: "Explore the cutaway and inspect its organelles.",
    rootName: "animal_cell",
    heroPrefabPath: "Specimens/AnimalCell/animal-cell.glb",
    galleryPrefabPath: "Specimens/AnimalCell/animal-cell-preview.glb",
    boundaryId: "membrane",
    displayWidthCm: 32,
    presentationPitch: 1.187,
    anatomy: [
        {
            id: "membrane", typeId: "plasma-membrane", name: "Plasma membrane",
            nodeName: "membrane", parentId: null,
            selectable: true, extractable: true,
            visualColor: "lavender",
            materialNames: ["Lavender membrane"], sourceTriangles: 12076,
        },
        {
            id: "cytoplasm", typeId: "cytoplasm", name: "Cytoplasm",
            nodeName: "cytoplasm", parentId: null,
            selectable: false, extractable: false,
            visualColor: "blue",
            materialNames: ["Blue cytoplasm"], sourceTriangles: 2086,
        },
        {
            id: "nucleus", typeId: "nucleus", name: "Nucleus",
            nodeName: "nucleus", parentId: null,
            selectable: true, extractable: true,
            visualColor: "violet and deep violet",
            materialNames: ["Violet nucleus","Deep violet nucleolus"], sourceTriangles: 8624,
        },
        {
            id: "nucleolus", typeId: "nucleolus", name: "Nucleolus",
            nodeName: "nucleolus", parentId: "nucleus",
            selectable: true, extractable: false,
            visualColor: "deep violet",
            materialNames: ["Deep violet nucleolus"], sourceTriangles: 840,
        },
        {
            id: "er", typeId: "endoplasmic-reticulum", name: "Endoplasmic reticulum",
            nodeName: "er", parentId: null,
            selectable: true, extractable: true,
            visualColor: "purple and rose",
            materialNames: ["Purple endoplasmic reticulum","Rose Golgi apparatus"], sourceTriangles: 17208,
        },
        {
            id: "golgi", typeId: "golgi-apparatus", name: "Golgi apparatus",
            nodeName: "golgi", parentId: null,
            selectable: true, extractable: true,
            visualColor: "rose pink",
            materialNames: ["Rose Golgi apparatus"], sourceTriangles: 8532,
        },
        {
            id: "fibers", typeId: "cytoskeleton", name: "Cytoskeleton",
            nodeName: "fibers", parentId: null,
            selectable: true, extractable: false,
            visualColor: "powder blue",
            materialNames: ["Powder blue cytoskeleton"], sourceTriangles: 7344,
        },
        {
            id: "vesicles", typeId: "vesicle", name: "Vesicle group",
            nodeName: "vesicles", parentId: null,
            selectable: true, extractable: false,
            visualColor: "golden yellow",
            materialNames: ["Golden vesicles"], sourceTriangles: 3360,
        },
        {
            id: "centrioles", typeId: "centriole", name: "Centriole pair",
            nodeName: "centrioles", parentId: null,
            selectable: true, extractable: true,
            visualColor: "ochre gold",
            materialNames: ["Ochre centrioles"], sourceTriangles: 288,
        },
        {
            id: "ribosomes_free", typeId: "ribosome", name: "Free ribosomes",
            nodeName: "ribosomes_free", parentId: null,
            selectable: true, extractable: false,
            visualColor: "pale lavender",
            materialNames: ["Pale ribosomes"], sourceTriangles: 1920,
        },
        {
            id: "ribosomes_er", typeId: "ribosome", name: "Rough ER ribosomes",
            nodeName: "ribosomes_er", parentId: "er",
            selectable: true, extractable: false,
            visualColor: "pale lavender",
            materialNames: ["Pale ribosomes"], sourceTriangles: 3024,
        },
        {
            id: "mitochondrion_01", typeId: "mitochondrion", name: "Mitochondrion 1",
            nodeName: "mitochondrion_01", parentId: null,
            selectable: true, extractable: true,
            visualColor: "coral and peach",
            materialNames: ["Coral mitochondria","Peach cristae"], sourceTriangles: 3660,
        },
        {
            id: "mitochondrion_02", typeId: "mitochondrion", name: "Mitochondrion 2",
            nodeName: "mitochondrion_02", parentId: null,
            selectable: true, extractable: true,
            visualColor: "coral and peach",
            materialNames: ["Coral mitochondria","Peach cristae"], sourceTriangles: 3660,
        },
        {
            id: "mitochondrion_03", typeId: "mitochondrion", name: "Mitochondrion 3",
            nodeName: "mitochondrion_03", parentId: null,
            selectable: true, extractable: true,
            visualColor: "coral and peach",
            materialNames: ["Coral mitochondria","Peach cristae"], sourceTriangles: 3660,
        },
        {
            id: "mitochondrion_04", typeId: "mitochondrion", name: "Mitochondrion 4",
            nodeName: "mitochondrion_04", parentId: null,
            selectable: true, extractable: true,
            visualColor: "coral and peach",
            materialNames: ["Coral mitochondria","Peach cristae"], sourceTriangles: 3660,
        },
    ],
}

function plantPart(key: string, typeId: string, name: string, visualColor: string,
    materialNames: readonly string[], options: Partial<Pick<AnatomyDefinition,
        "parentId" | "selectable" | "extractable" | "pickMesh" | "enclosing">> = {}): AnatomyDefinition {
    const id = "plant_" + key
    return { id, nodeName: id, typeId, name, visualColor, materialNames,
        parentId: null, selectable: true, extractable: false, ...options }
}

export const plantCell: SpecimenDefinition = {
    id: "plant-cell",
    name: "Plant cell",
    classification: "Leaf mesophyll cell",
    description: "Explore chloroplasts, the cell wall and the central vacuole.",
    rootName: "plant_cell",
    heroPrefabPath: "Specimens/PlantCell/plant-cell.glb",
    galleryPrefabPath: "Specimens/PlantCell/plant-cell-preview.glb",
    boundaryId: "plant_wall",
    displayWidthCm: 32,
    presentationPitch: 1.19,
    developmentOnly: true,
    anatomy: [
        plantPart("wall", "cell-wall", "Cell wall", "sage green", ["Sage cell wall", "Fresh wall cut"],
            { pickMesh: true, enclosing: true }),
        plantPart("membrane", "plasma-membrane", "Plasma membrane", "olive green", ["Olive plasma membrane"],
            { pickMesh: true, enclosing: true }),
        plantPart("cytoplasm", "cytoplasm", "Cytoplasm", "warm green", ["Warm green cytoplasm"], { selectable: false }),
        plantPart("nucleus", "nucleus", "Nucleus", "violet", ["Violet nucleus", "Deep violet nucleolus"], { extractable: true }),
        plantPart("nucleolus", "nucleolus", "Nucleolus", "deep violet", ["Deep violet nucleolus"], { parentId: "plant_nucleus" }),
        plantPart("er", "endoplasmic-reticulum", "Rough endoplasmic reticulum", "purple", ["Purple endoplasmic reticulum"],
            { extractable: true, pickMesh: true }),
        plantPart("ribosomes", "ribosome", "Ribosome group", "pale lavender", ["Pale ribosomes"],
            { parentId: "plant_er", pickMesh: true }),
        plantPart("golgi", "golgi-apparatus", "Golgi apparatus", "rose", ["Rose Golgi apparatus"], { extractable: true }),
        plantPart("vacuole", "central-vacuole", "Central vacuole", "blue-green teal", ["Central vacuole"], { enclosing: true }),
        ...[1, 2].map(index => plantPart("mitochondrion_0" + index, "mitochondrion", "Mitochondrion " + index,
            "coral and peach", ["Coral mitochondria", "Peach cristae"], { extractable: true })),
        ...[1, 2, 3, 4, 5].map(index => plantPart("chloroplast_0" + index, "chloroplast", "Chloroplast " + index,
            "green and yellow-green", ["Chloroplast outer envelope", "Chloroplast inner cut", "Thylakoid stacks"],
            { extractable: true })),
    ],
}

export const specimenCatalog: readonly SpecimenDefinition[] = [animalCell, plantCell, ...additionalSpecimens]
