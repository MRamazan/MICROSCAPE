"""Verify material palettes, stable plant bindings, and the untouched upstream assets."""
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from audit_expansion import FILES, glb_inventory

PLANT_TYPES = {
    "wall": "cell-wall", "membrane": "plasma-membrane", "cytoplasm": "cytoplasm",
    "nucleus": "nucleus", "nucleolus": "nucleolus", "er": "endoplasmic-reticulum",
    "golgi": "golgi-apparatus", "ribosomes": "ribosome", "vacuole": "central-vacuole",
}
PLANT_PARENTS = {"plant_nucleolus": "plant_nucleus", "plant_ribosomes": "plant_er"}
EXTRACTABLE = {"chloroplast", "mitochondrion", "nucleus", "endoplasmic-reticulum", "golgi-apparatus"}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def palette(record):
    return {entry["name"]: entry.get("pbrMetallicRoughness", {}).get("baseColorFactor", [1, 1, 1, 1])
            for entry in record["materials"]}


def plant_instances(record):
    nodes = record["nodes"]
    parents = {nodes[child]["name"]: node["name"] for node in nodes for child in node.get("children", [])}
    manifest = []
    for node in nodes:
        if "mesh" not in node:
            continue
        name = node["name"]
        key = name.removeprefix("plant_")
        kind = key.rsplit("_", 1)[0] if key.endswith(tuple(f"_{i:02d}" for i in range(1, 6))) else PLANT_TYPES[key]
        parent = parents[name]
        if parent != PLANT_PARENTS.get(name, "plant_cell"):
            raise ValueError(f"Unexpected hierarchy for {name}: {parent}")
        manifest.append({"id": name, "node": name, "anatomyType": kind,
                         "parent": None if parent == "plant_cell" else parent,
                         "selectable": key != "cytoplasm", "extractable": kind in EXTRACTABLE,
                         "gltfLocalTransform": {k: node[k] for k in ("translation", "rotation", "scale") if k in node}})
    return sorted(manifest, key=lambda item: item["id"])


def main():
    source, project = (Path(value).resolve() for value in sys.argv[sys.argv.index("--") + 1:])
    evidence = project / "docs/evidence/phase-06"
    audit = json.loads((evidence / "source-audit.json").read_text(encoding="utf-8"))
    output = project / "source-assets/models"
    records = {}
    for name in FILES:
        original_glb = source / "public" / f"{name}.glb"
        if digest(original_glb) != audit[name]["glb"]["sha256"] or digest(source / f"{name}.blend") != audit[name]["blend"]["sha256"]:
            raise ValueError(f"The original bytes changed for {name}.")
        original = palette(audit[name]["glb"])
        paths = [output / f"{name}.glb", output / f"{name}-preview.glb"]
        if not all(p.exists() for p in paths):
            continue
        variants = [glb_inventory(p) for p in paths]
        if not all(0 < variant["triangles"] < audit[name]["glb"]["triangles"] for variant in variants):
            raise ValueError(f"Expected lower triangle budgets for {name}.")
        results = []
        for path, variant in zip(paths, variants):
            surface_colors = palette(variant)
            if surface_colors.keys() != original.keys() or any(
                abs(a - b) > 0.0001 for key, color in surface_colors.items() for a, b in zip(color, original[key])
            ):
                raise ValueError(f"Palette changed in {path.name}.")
            results.append({
                "path": str(path.relative_to(project)).replace("\\", "/"),
                **{key: variant[key] for key in ("sha256", "bytes", "triangles", "vertices", "meshes", "primitives")},
                "materialNames": list(surface_colors),
                "nodeNames": [node["name"] for node in variant["nodes"]],
            })
        records[name] = {"originalsUnchanged": True, "paletteMatch": True, "hero": results[0], "gallery": results[1]}
        if name == "plant-cell":
            hero, gallery = (plant_instances(variant) for variant in variants)
            if len(hero) != 16 or len({item["id"] for item in hero}) != 16:
                raise ValueError("Expected sixteen unique plant anatomy bindings.")
            comparable = lambda items: [{k: v for k, v in item.items() if k != "gltfLocalTransform"} for item in items]
            if comparable(hero) != comparable(gallery):
                raise ValueError("Hero and gallery identity or hierarchy differ.")
            manifest = {"specimenId": "plant-cell", "displayName": "Plant cell", "classification": "Leaf mesophyll cell",
                        "widthCm": 32, "developmentOnly": True, "boundaryId": "plant_wall",
                        "source": "Cell Atelier plant-cell.blend", "license": "../LICENSE",
                        "knowledgeSource": "https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells",
                        "instances": hero}
            target = project / "source-assets/metadata/plant-cell.json"
            target.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    if digest(source / "LICENSE") != digest(project / "source-assets/LICENSE"):
        raise ValueError("The original MIT notice does not match.")
    (evidence / "preparation-validation.json").write_text(json.dumps(records, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
