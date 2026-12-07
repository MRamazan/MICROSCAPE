"""Read the original Cell Atelier files and write Phase 6 inventory evidence."""
import hashlib
import json
import struct
import sys
from pathlib import Path

import bpy

FILES = ("plant-cell", "cyanobacterium", "neuron", "white-blood-cell",
         "red-blood-cell", "sperm-cell")


def read_glb(path):
    data = path.read_bytes()
    magic, version, byte_count, json_size, chunk_type = struct.unpack_from("<5I", data)
    if (magic, version, byte_count, chunk_type) != (0x46546C67, 2, len(data), 0x4E4F534A):
        raise ValueError(f"Invalid GLB header for {path.name}")
    return json.loads(data[20:20 + json_size])


def glb_inventory(path):
    doc = read_glb(path)
    meshes, accessors = doc["meshes"], doc["accessors"]
    primitives = [p for mesh in meshes for p in mesh["primitives"]]
    if any(p.get("mode", 4) != 4 for p in primitives):
        raise ValueError(f"Non-triangle primitive in {path.name}")
    return {
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "bytes": path.stat().st_size,
        "triangles": sum(accessors[p["indices"]]["count"] // 3 for p in primitives),
        "vertices": sum(accessors[p["attributes"]["POSITION"]]["count"] for p in primitives),
        "meshes": len(meshes), "primitives": len(primitives),
        "materials": doc.get("materials", []), "textures": doc.get("images", []),
        "nodes": doc["nodes"],
    }


def blend_inventory(path):
    bpy.ops.wm.open_mainfile(filepath=str(path))
    scene = bpy.context.scene
    depsgraph = bpy.context.evaluated_depsgraph_get()
    nodes, low, high = [], [float("inf")] * 3, [-float("inf")] * 3
    for obj in sorted(scene.objects, key=lambda item: item.name):
        if obj.type != "MESH":
            continue
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        mesh.calc_loop_triangles()
        for vertex in mesh.vertices:
            point = obj.matrix_world @ vertex.co
            for axis, value in enumerate(point):
                low[axis] = min(low[axis], value)
                high[axis] = max(high[axis], value)
        nodes.append({
            "name": obj.name, "parent": obj.parent.name if obj.parent else None,
            "semantic": obj.get("organelle"), "localMatrix": [list(row) for row in obj.matrix_local],
            "vertices": len(mesh.vertices), "triangles": len(mesh.loop_triangles),
            "materials": [m.name for m in mesh.materials if m],
        })
        evaluated.to_mesh_clear()
    return {
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "sceneNodes": len(scene.objects),
        "meshObjects": len(nodes), "units": scene.unit_settings.system,
        "vertices": sum(n["vertices"] for n in nodes), "triangles": sum(n["triangles"] for n in nodes),
        "min": low, "max": high, "dimensions": [b - a for a, b in zip(low, high)],
        "nodes": nodes, "fileImages": [i.filepath for i in bpy.data.images if i.source == "FILE"],
    }


if __name__ == "__main__":
    source, output = (Path(p).resolve() for p in sys.argv[sys.argv.index("--") + 1:])
    specimens = {name: {"blend": blend_inventory(source / f"{name}.blend"),
                        "glb": glb_inventory(source / "public" / f"{name}.glb")} for name in FILES}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(specimens, indent=2) + "\n", encoding="utf-8")
