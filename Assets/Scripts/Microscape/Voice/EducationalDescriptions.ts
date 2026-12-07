// English adaptations of Cell Atelier educational text, MIT, Copyright (c) 2026 Cell Atelier contributors.
// Source keys, original wording, and editorial notes are in source-assets/metadata/cell-atelier-content-mapping.json.
const cellKnowledge: Record<string, string> = {
    "plasma-membrane": "The plasma membrane is a selective boundary between the cell and its surroundings. Its double layer of lipids and embedded proteins regulate what moves through it. Proteins at the surface also help cells recognize signals and respond to them.",
    cytoplasm: "The cytoplasm is the material inside the cell membrane outside the nucleus. It includes the fluid called cytosol and the structures suspended in it. Many chemical reactions take place in the cytosol, while the model shows the cytoplasm as a simplified colored region.",
    nucleus: "The nucleus holds most of the cell's DNA and helps regulate which genes are active. A two-layered membrane surrounds the DNA and its associated proteins. The dark sphere in the cutaway represents the nucleolus, which helps assemble ribosomes.",
    nucleolus: "The nucleolus is a dense region inside the nucleus with no membrane of its own. It makes and processes ribosomal RNA and combines it with proteins to assemble ribosome subunits. These subunits leave the nucleus and take part in protein production.",
    mitochondrion: "Mitochondria are major sites of aerobic respiration. Folds called cristae give the inner membrane more surface area for proteins that work together to make ATP. Cells use ATP to power many activities, including movement and the transport of molecules.",
    "endoplasmic-reticulum": "The endoplasmic reticulum is a connected network of membranes near the nucleus. Ribosomes on rough ER make proteins that the ER helps process. Smooth ER lacks attached ribosomes and helps make lipids. The model shows these regions as folded sheets and branching tubes.",
    "golgi-apparatus": "The Golgi apparatus is a stack of flattened membrane sacs that receives material from the endoplasmic reticulum. It modifies and sorts proteins and lipids, then packages them for delivery. The small round structures near the stack represent transport vesicles.",
    cytoskeleton: "The cytoskeleton is a network of protein fibers that helps maintain cell shape. Its fibers also support movement and act as tracks for transporting material within the cell. The pale strands in the model simplify several different kinds of fibers.",
    centriole: "Centrioles are cylinders built from nine groups of microtubules. They usually occur as a pair in an animal cell's centrosome, which helps organize microtubules, including those involved in cell division. This model shows a pair of centrioles at roughly right angles.",
    vesicle: "Vesicles are small sacs surrounded by membranes. Some carry proteins and other cargo between compartments or to the cell surface. Others store substances temporarily. The gold spheres stand for vesicles dispersed in the cytoplasm, and their sizes are illustrative.",
    ribosome: "Ribosomes use instructions carried by messenger RNA to join amino acids into proteins. Each ribosome has two subunits made of RNA and proteins, with no enclosing membrane. Ribosomes can work freely in the cytoplasm or attach to the rough endoplasmic reticulum.",
}

const descriptions: Record<string, Record<string, string>> = {
    "animal-cell": cellKnowledge,
    "plant-cell": {
        ...cellKnowledge,
        chloroplast: "Chloroplasts capture light energy for photosynthesis. Inside, flattened membranes called thylakoids form stacks called grana, linked by other membrane sheets. The light reactions on these membranes help supply the energy needed to build sugars from carbon dioxide.",
        "central-vacuole": "The central vacuole is a large compartment filled with cell sap and enclosed by a membrane called the tonoplast. It stores water and dissolved substances. As it fills, it helps maintain the pressure that presses the cell contents against the wall and keeps the tissue firm.",
        "cell-wall": "The plant cell wall lies outside the plasma membrane. It contains cellulose and other carbohydrates that support and protect the cell. The wall helps hold its shape as water inside pushes outward. The thick cut edge distinguishes it from the thinner membrane.",
        "endoplasmic-reticulum": "The endoplasmic reticulum is a connected system of membrane sacs and tubes near the nucleus. The folded layers in this plant model represent rough ER, with ribosomes attached. Proteins made there can be processed and carried to other parts of the cell.",
        "golgi-apparatus": "The plant Golgi apparatus modifies and sorts proteins for delivery and helps make some of the carbohydrates in the cell wall. Its stack of flat membrane sacs is shown near small vesicles, which represent carriers moving material to and from the stack.",
    },
    cyanobacterium: {
        nucleoid: "The nucleoid is the region containing most of the cyanobacterium's DNA. It has no surrounding nuclear membrane. The gold curves are a diagram of how DNA occupies the region. They do not show the chromosome's exact shape, length, or copy number.",
        ribosome: "Cyanobacteria use ribosomes to read messenger RNA and build proteins. These small structures have no enclosing membrane and are dispersed through the cytoplasm. The purple dots in the model are enlarged for visibility and do not represent the number of ribosomes in a cell.",
        thylakoid: "Thylakoids are internal membranes that hold light-catching pigments and machinery for photosynthesis. In this cyanobacterium they lie directly in the cell interior. The curved sheets depict the membranes, and the small particles represent light-harvesting complexes.",
        "plasma-membrane": "The plasma membrane encloses the cytoplasm just inside the cell wall. Its lipids and proteins regulate which substances enter or leave and help maintain conditions inside. This boundary is separate from the photosynthetic membranes deeper in the cyanobacterium.",
        "cell-wall": "The cyanobacterial wall contains peptidoglycan, which supports the envelope and helps it withstand internal pressure. An outer membrane also forms part of the envelope. The dark shell combines these two layers in one mesh. A plant cell wall is built mainly from different materials.",
        cytoplasm: "The cytoplasm contains ribosomes, DNA, and molecules involved in the chemistry that keeps the cell working. There is no membrane-bound nucleus, mitochondrion, or chloroplast. The colored bed in the cutaway represents the cell interior rather than another boundary.",
    },
    neuron: {
        soma: "The cell body, or soma, contains the nucleus, cytoplasm, and many of the neuron's organelles. It keeps the cell functioning and helps integrate signals arriving from its branches. The open cutaway shows a simplified interior rather than a complete organelle inventory.",
        nucleus: cellKnowledge.nucleus,
        nucleolus: cellKnowledge.nucleolus,
        dendrite: "Dendrites are branches that extend from the neuron's cell body. They usually receive input from other cells and carry its effects toward the soma, where different inputs can be combined. The tree of branches represents the arrangement schematically.",
        axon: "The axon is a long extension that carries electrical signals called action potentials away from the cell body. Some axons have an insulating myelin sheath in segments. In the model, the thin fiber continues through the gaps and the insulated segments.",
        myelin: "Glial cells form myelin by wrapping layers of membrane around some axons. This insulation speeds the movement of electrical signals along the axon. The separated segments leave small gaps known as nodes of Ranvier, where the signal is renewed.",
        "axon-terminal": "Axon terminals are branches and endings at the far end of the axon. They communicate with other cells at junctions called synapses. At many synapses, an arriving electrical signal causes the terminal to release chemical messengers.",
        "plasma-membrane": cellKnowledge["plasma-membrane"],
    },
    neutrophil: {
        nucleus: "The nucleus contains DNA and regulates which genes are active. In a mature neutrophil it is divided into several connected lobes that make up one nucleus. This shape distinguishes it from the round nucleus shown in the general animal-cell model.",
        granule: "Neutrophil granules are membrane-bound packages of proteins and enzymes used in defense against microbes. Different types contain different mixtures and can deliver their contents where they are needed. The model uses one simplified group and color for these granules.",
        mitochondrion: "Neutrophils contain mitochondria, which contribute to metabolism and other cell processes. They rely mainly on glycolysis for their ATP, so the general animal-cell energy explanation needs that qualification here. In the cutaway, the depicted mitochondria are grouped into one selectable assembly.",
        "plasma-membrane": cellKnowledge["plasma-membrane"],
        cytoplasm: cellKnowledge.cytoplasm,
    },
    "red-blood-cell": {
        "plasma-membrane": "A flexible plasma membrane and its supporting protein network help the red blood cell keep its shape and squeeze through narrow vessels. The cell is a disc with a depression on each face and no hole. Its mature interior lacks a nucleus and mitochondria.",
        cytoplasm: "The cytoplasm is rich in hemoglobin, a soluble protein that binds oxygen reversibly for transport. The mature cell has no nucleus or mitochondria and obtains ATP mainly through glycolysis. The light red solid depicts the space filled by cytoplasm, with no separate hemoglobin particles.",
    },
    "sperm-cell": {
        acrosome: "The acrosome is a cap on the front of the sperm head. It develops from Golgi-associated vesicles and contains proteins involved in fertilization. During the acrosome reaction, its contents help the sperm interact with and pass through layers around the egg.",
        nucleus: "A tightly packed nucleus occupies most of the sperm head. It holds one set of chromosomes that can contribute genetic information to an embryo. The purple oval represents the compressed nucleus, without depicting individual chromosomes or the fine detail of their packaging.",
        "mitochondrial-sheath": "Mitochondria wind around the base of the flagellum in the sperm midpiece, forming a sheath. They contribute energy for movement, alongside other energy-producing pathways. The orange structures illustrate their spiral arrangement with simplified sizes and numbers.",
        flagellum: "The flagellum extends behind the sperm head. A microtubule assembly called the axoneme runs along its interior and helps produce the beating motion that propels the cell. The model shows the tail as a whole without separately modeling its microscopic layers.",
    },
}

export function educationalDescription(specimenId: string, typeId: string): string | undefined {
    return descriptions[specimenId]?.[typeId]
}
