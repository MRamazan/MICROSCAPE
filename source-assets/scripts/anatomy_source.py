"""Short teaching entries adapted from the Cell Atelier audit and viewer."""
CONTENT = {
    "plasma-membrane": {
        "english_name": "Plasma membrane", "synonyms": ["cell membrane", "outer membrane"],
        "shape_description": "A thin boundary shown as a rounded cutaway shell.",
        "function": "Controls what enters and leaves the cell and helps the cell respond to signals.",
        "facts": ["The open edge and thickness are exaggerated so you can see inside."],
        "related_anatomy_type_ids": ["cytoplasm", "cytoskeleton"], "audit_id": "membrane",
    },
    "cytoplasm": {
        "english_name": "Cytoplasm", "synonyms": ["cell interior"],
        "shape_description": "A shallow blue cutaway surface representing the cell interior.",
        "function": "Provides the environment where many cell processes take place.",
        "facts": ["In this model the blue mesh stands for the surrounding interior."],
        "related_anatomy_type_ids": ["plasma-membrane", "cytoskeleton"], "audit_id": "cytoplasm",
    },
    "nucleus": {
        "english_name": "Nucleus", "synonyms": ["cell nucleus"],
        "shape_description": "A rounded purple compartment with an open cutaway and a dark sphere inside.",
        "function": "Holds most of the cell's DNA and helps control which genes are active.",
        "facts": ["The dark sphere represents the nucleolus."],
        "related_anatomy_type_ids": ["nucleolus", "endoplasmic-reticulum"], "audit_id": "nucleus",
    },
    "nucleolus": {
        "english_name": "Nucleolus", "synonyms": ["nuclear body"],
        "shape_description": "A dark violet sphere within the nucleus cutaway.",
        "function": "Helps assemble the parts that become ribosomes.",
        "facts": ["The nucleolus has no membrane of its own."],
        "related_anatomy_type_ids": ["nucleus", "ribosome"], "audit_id": "nucleolus",
    },
    "endoplasmic-reticulum": {
        "english_name": "Endoplasmic reticulum", "synonyms": ["ER", "rough ER", "smooth ER"],
        "shape_description": "Folded purple sheets dotted with particles and adjoining rose-colored tubules.",
        "function": "Helps make and process proteins and lipids.",
        "facts": ["Rough ER has attached ribosomes. Smooth ER lacks them."],
        "related_anatomy_type_ids": ["nucleus", "ribosome", "golgi-apparatus"], "audit_id": "er",
    },
    "golgi-apparatus": {
        "english_name": "Golgi apparatus", "synonyms": ["Golgi", "Golgi body", "Golgi complex"],
        "shape_description": "Curved rose-colored stacks with small round vesicles.",
        "function": "Modifies, sorts, and packages proteins and lipids for delivery.",
        "facts": ["The flattened sacs in the stack are called cisternae."],
        "related_anatomy_type_ids": ["endoplasmic-reticulum", "vesicle"], "audit_id": "golgi",
    },
    "mitochondrion": {
        "english_name": "Mitochondrion", "synonyms": ["mitochondria", "mitochondrial organelle"],
        "shape_description": "An oval coral cutaway with a peach rim and repeated inner folds.",
        "function": "Makes much of the cell's ATP during aerobic respiration.",
        "facts": ["The inner-membrane folds are called cristae. They increase the membrane's surface area.",
                  "The four examples are schematic and do not represent a typical count."],
        "related_anatomy_type_ids": ["cytoplasm"], "audit_id": "mitochondria",
    },
    "cytoskeleton": {
        "english_name": "Cytoskeleton", "synonyms": ["cell scaffold", "cytoskeletal fibers"],
        "shape_description": "A loose network of fine pale-blue strands.",
        "function": "Helps maintain cell shape and supports movement and transport inside the cell.",
        "related_anatomy_type_ids": ["centriole", "plasma-membrane"], "audit_id": "fibers",
    },
    "vesicle": {
        "english_name": "Vesicle", "synonyms": ["vesicles", "membrane sac"],
        "shape_description": "Small rounded sacs shown as gold particles in the cytoplasm.",
        "function": "Carries or stores material inside the cell.",
        "related_anatomy_type_ids": ["golgi-apparatus", "endoplasmic-reticulum"], "audit_id": "vesicles",
    },
    "ribosome": {
        "english_name": "Ribosome", "synonyms": ["ribosomes", "free ribosomes", "ER-bound ribosomes"],
        "shape_description": "Tiny lavender particles shown free in the cytoplasm or attached to rough ER.",
        "function": "Reads messenger RNA to build proteins.",
        "facts": ["The model exaggerates ribosome size. Some are free and some are bound to rough ER."],
        "related_anatomy_type_ids": ["endoplasmic-reticulum", "nucleolus"], "audit_id": "ribosomes",
    },
    "centriole": {
        "english_name": "Centriole", "synonyms": ["centrioles", "centriole pair"],
        "shape_description": "Two roughly perpendicular golden cylinders, each shown as a ring of tubes.",
        "function": "Helps the centrosome organize microtubules, including during cell division.",
        "facts": ["This cell shows a pair of centrioles.",
                  "The tube bundles simplify the nine sets of microtubule triplets in each centriole."],
        "related_anatomy_type_ids": ["cytoskeleton"], "audit_id": "centrioles",
    },
}

DISPLAY_NAMES = {
    "mitochondrion_01": "Mitochondrion 1",
    "mitochondrion_02": "Mitochondrion 2",
    "mitochondrion_03": "Mitochondrion 3",
    "mitochondrion_04": "Mitochondrion 4",
    "centrioles": "Centriole pair",
    "ribosomes_er": "Rough ER ribosomes",
    "ribosomes_free": "Free ribosomes",
    "vesicles": "Vesicle group",
}

VISUAL_COLORS = {
    "membrane": "lavender", "cytoplasm": "blue", "nucleus": "violet and deep violet",
    "nucleolus": "deep violet", "er": "purple and rose", "golgi": "rose pink",
    "fibers": "powder blue", "vesicles": "golden yellow", "centrioles": "ochre gold",
    "ribosomes_er": "pale lavender", "ribosomes_free": "pale lavender",
    **{f"mitochondrion_{i:02d}": "coral and peach" for i in range(1, 5)},
}

