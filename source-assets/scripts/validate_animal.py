"""Inspect the original BLEND, prepared BLEND and reimported GLBs in Blender."""
import hashlib
import json
import math
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector

SCRIPTS = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(SCRIPTS))
from anatomy_source import CONTENT, DISPLAY_NAMES, VISUAL_COLORS
from prepare_animal import ANATOMY, EXTRACTABLE, MITO_POSITIONS, PARENTS, ROOT_ID

PACKAGE = SCRIPTS.parent
REPO = PACKAGE.parent
MODELS = PACKAGE / "models"
MATRIX_TOL = 1e-5
POSITION_TOL = 5e-5
BLENDER_TO_GLTF = Matrix.Rotation(-math.pi / 2, 4, "X")
MITO_IDS = [entry[0] for entry in MITO_POSITIONS]


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
                    encoding="utf-8")


def read_glb(path):
    contents = path.read_bytes()
    magic, version, total, length, json_type = struct.unpack_from("<4sIIII", contents)
    assert (magic, version, total, json_type) == (b"glTF", 2, len(contents), 0x4E4F534A)
    return json.loads(contents[20:20 + length])


def triangles(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def primitives(doc, node):
    return doc["meshes"][node["mesh"]]["primitives"]


def primitive_triangles(doc, primitive):
    assert primitive.get("mode", 4) == 4
    return doc["accessors"][primitive["indices"]]["count"] // 3


def glb_stats(doc, path):
    all_primitives = [p for mesh in doc["meshes"] for p in mesh["primitives"]]
    return {
        "bytes": path.stat().st_size,
        "triangles": sum(primitive_triangles(doc, p) for p in all_primitives),
        "accessor_vertices": sum(doc["accessors"][p["attributes"]["POSITION"]]["count"]
                                 for p in all_primitives),
        "mesh_nodes": sum("mesh" in node for node in doc["nodes"]),
        "nodes": len(doc["nodes"]),
        "material_primitives": len(all_primitives),
        "materials": len(doc["materials"]),
        "extensions_used": doc.get("extensionsUsed", []),
        "textures": len(doc.get("textures", [])),
    }


def matrix_error(a, b):
    return max(abs(a[i][j] - b[i][j]) for i in range(4) for j in range(4))


def vec(seq):
    return [float(x) for x in seq]


def bbox(points):
    return {
        "min": [min(point[i] for point in points) for i in range(3)],
        "max": [max(point[i] for point in points) for i in range(3)],
    }


def group_bounds(obj, include_children=True, basis=None):
    members = [obj, *obj.children_recursive] if include_children else [obj]
    inverse = obj.matrix_world.inverted()
    points = [inverse @ member.matrix_world @ vertex.co for member in members
              if member.type == "MESH" for vertex in member.data.vertices]
    if basis is not None:
        points = [basis @ point for point in points]
    return bbox(points)


def scene_bounds(objects):
    return bbox([obj.matrix_world @ vertex.co for obj in objects
                 for vertex in obj.data.vertices])


def box_error(a, b):
    return max(abs(x - y) for field in ("min", "max") for x, y in zip(a[field], b[field]))


def node_trs(node):
    assert "matrix" not in node, "Expected glTF TRS values"
    return {
        "translation": node.get("translation", [0, 0, 0]),
        "rotation_xyzw": node.get("rotation", [0, 0, 0, 1]),
        "scale": node.get("scale", [1, 1, 1]),
    }


def local_basis(trs):
    x, y, z, w = trs["rotation_xyzw"]
    matrix = Matrix.LocRotScale(Vector(trs["translation"]), Quaternion((w, x, y, z)),
                                Vector(trs["scale"]))
    return BLENDER_TO_GLTF.inverted() @ matrix @ BLENDER_TO_GLTF


def blender_trs(matrix):
    position, rotation, scale = matrix.decompose()
    return {"translation": vec(position), "rotation_xyzw": [*vec(rotation)[1:], rotation.w],
            "scale": vec(scale)}


def source_checks():
    bpy.ops.wm.open_mainfile(filepath=str(REPO / "animal-cell.blend"), load_ui=False)
    objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    material_colors = {}
    triangle_breakdown = {}
    category_materials = {}
    for obj in objects:
        category = obj["organelle"]
        triangle_breakdown[category] = triangles(obj)
        category_materials[category] = sorted({material.name for material in obj.data.materials})
        for material in obj.data.materials:
            pbr = material.node_tree.nodes.get("Principled BSDF")
            material_colors[material.name] = vec(pbr.inputs["Base Color"].default_value)
    return {"bytes": (REPO / "animal-cell.blend").stat().st_size,
            "scene_objects": len(bpy.context.scene.objects), "mesh_objects": len(objects),
            "triangles": sum(triangle_breakdown.values()), "materials": len(material_colors),
            "triangle_breakdown": triangle_breakdown, "category_materials": category_materials,
            "bounds_blender": scene_bounds(objects)}, material_colors


def component_materials(obj):
    """Verify logical anatomy from authored mesh islands, before glTF seam splits."""
    vertices = len(obj.data.vertices)
    roots = list(range(vertices))

    def find(i):
        while i != roots[i]:
            roots[i] = roots[roots[i]]
            i = roots[i]
        return i

    for edge in obj.data.edges:
        a, b = edge.vertices
        roots[find(b)] = find(a)
    island_materials = {}
    for poly in obj.data.polygons:
        island_materials.setdefault(find(poly.vertices[0]), set()).add(
            obj.data.materials[poly.material_index].name)
    return sorted(sorted(names) for names in island_materials.values())


def nodes_by_name(doc):
    nodes = {node["name"]: (index, node) for index, node in enumerate(doc["nodes"])}
    assert len(nodes) == len(doc["nodes"])
    return nodes


def validate_structure(doc, material_colors, category_materials):
    nodes = nodes_by_name(doc)
    assert set(nodes) == {ROOT_ID, *ANATOMY}
    parents = {doc["nodes"][child]["name"]: node["name"]
               for node in doc["nodes"] for child in node.get("children", [])}
    assert doc["scenes"][doc.get("scene", 0)]["nodes"] == [nodes[ROOT_ID][0]]
    assert doc.get("textures", []) == [] and not doc.get("extensionsRequired")
    assert not any(doc.get(k) for k in ("images", "skins", "animations", "cameras"))
    assert all("uri" not in b for b in doc["buffers"])
    assert {m["name"] for m in doc["materials"]} == set(material_colors)
    for material in doc["materials"]:
        name = material["name"]
        pbr = material["pbrMetallicRoughness"]
        assert max(abs(x - y) for x, y in zip(pbr["baseColorFactor"],
                                            material_colors[name])) < 1e-6
        assert .46 <= pbr["roughnessFactor"] <= .56 and pbr["metallicFactor"] == 0
        assert material.get("alphaMode", "OPAQUE") == "OPAQUE" and material["doubleSided"]
    for key, anatomy_id in ANATOMY.items():
        _, node = nodes[key]
        extras = node["extras"]
        assert extras["instance_id"] == node["name"] == key
        assert extras["anatomy_type_id"] == anatomy_id and extras["specimen_id"] == "animal-cell"
        assert bool(extras["extractable"]) == (key in EXTRACTABLE)
        assert bool(extras["selectable"]) == (key != "cytoplasm")
        assert parents[key] == PARENTS.get(key, ROOT_ID)
        names = sorted(doc["materials"][p["material"]]["name"] for p in primitives(doc, node))
        assert names == category_materials[extras["organelle"]], (key, names)
    return nodes


def manipulation_checks(objects, nodes):
    """Detach where appropriate, move/rotate/scale, then restore exported TRS."""
    world_rest = {name: obj.matrix_world.copy() for name, obj in objects.items()}
    local_rest = {name: obj.matrix_basis.copy() for name, obj in objects.items()}
    holder = bpy.data.objects.new("Temporary inspection anchor", None)
    bpy.context.collection.objects.link(holder)
    holder.location = (-6, 2, 1)
    holder.rotation_euler.z = .47
    bpy.context.view_layer.update()
    results = {}
    for key, target in objects.items():
        if key in {ROOT_ID, "cytoplasm"}:
            continue
        parent = target.parent
        parent_inverse = target.matrix_parent_inverse.copy()
        affected = {key, *(child.name for child in target.children_recursive)}
        if key in EXTRACTABLE:
            target.parent = holder
            target.matrix_parent_inverse = Matrix.Identity(4)
            target.matrix_world = world_rest[key]
            bpy.context.view_layer.update()
            assert matrix_error(target.matrix_world, world_rest[key]) < MATRIX_TOL

        transform = Matrix.Translation((1.4, -.7, .8))
        transform @= Matrix.Rotation(.51, 4, "Z") @ Matrix.Diagonal((1.14, .91, 1.22, 1))
        target.matrix_basis = target.matrix_basis @ transform
        bpy.context.view_layer.update()
        actual = {name for name, obj in objects.items()
                  if matrix_error(obj.matrix_world, world_rest[name]) > .001}
        assert actual == affected, (key, actual, affected)
        expected_delta = target.matrix_world @ world_rest[key].inverted()
        for name in affected:
            analytical = expected_delta @ world_rest[name]
            assert matrix_error(objects[name].matrix_world, analytical) < POSITION_TOL
        for child in target.children_recursive:
            assert matrix_error(child.matrix_basis, local_rest[child.name]) < MATRIX_TOL

        target.parent = parent
        target.matrix_parent_inverse = parent_inverse
        target.matrix_basis = local_basis(node_trs(nodes[key][1]))
        bpy.context.view_layer.update()
        error = max(matrix_error(obj.matrix_world, world_rest[name]) for name, obj in objects.items())
        local_error = max(matrix_error(obj.matrix_basis, local_rest[name]) for name, obj in objects.items())
        assert error < MATRIX_TOL and local_error < MATRIX_TOL, (key, error, local_error)
        results[key] = {"reparented_to_inspection_anchor": key in EXTRACTABLE,
                        "modified_world_transforms": sorted(actual),
                        "unrelated_transforms_unchanged": True,
                        "descendant_relative_transforms_unchanged": True,
                        "restored_objects_world_max_abs_error": error,
                        "restored_objects_local_max_abs_error": local_error}
    bpy.data.objects.remove(holder, do_unlink=True)
    return results


def highlight_check(objects):
    """A copied material can highlight one mitochondrion without recoloring siblings."""
    selected = objects["mitochondrion_01"]
    siblings = [objects[key] for key in MITO_IDS[1:]]
    index = next(i for i, slot in enumerate(selected.material_slots)
                 if slot.material.name == "Coral mitochondria")
    slot = selected.material_slots[index]
    shared = slot.material
    assert all(shared in [item.material for item in sibling.material_slots] for sibling in siblings)
    old_color = shared.diffuse_color[:]
    old_link = slot.link
    highlight = shared.copy()
    slot.link = "OBJECT"
    slot.material = highlight
    highlight.diffuse_color = (1, 1, 0, 1)
    highlight.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (1, 1, 0, 1)
    assert slot.material == highlight and shared.diffuse_color[:] == old_color
    assert all(shared in [item.material for item in sibling.material_slots] for sibling in siblings)
    slot.material = shared
    slot.link = old_link
    bpy.data.materials.remove(highlight)
    return True

def inspect_scene(doc, nodes, verify_components=False):
    bpy.context.view_layer.update()
    scene_objects = {obj.name: obj for obj in bpy.context.scene.objects}
    assert set(scene_objects) == set(nodes)
    assert scene_objects[ROOT_ID].type == "EMPTY"
    records = {}
    for key, anatomy_id in ANATOMY.items():
        index, node = nodes[key]
        obj = scene_objects[key]
        assert obj.type == "MESH" and obj.parent.name == PARENTS.get(key, ROOT_ID)
        assert obj["instance_id"] == key
        as_glb = node_trs(node)
        assert matrix_error(obj.matrix_local, local_basis(as_glb)) < MATRIX_TOL, key
        sub_bounds = group_bounds(obj, basis=BLENDER_TO_GLTF)
        self_bounds = group_bounds(obj, include_children=False, basis=BLENDER_TO_GLTF)
        selected_primitives = primitives(doc, node)
        accessors = [doc["accessors"][p["attributes"]["POSITION"]] for p in selected_primitives]
        raw_mesh_bounds = {
            "min": [min(a["min"][i] for a in accessors) for i in range(3)],
            "max": [max(a["max"][i] for a in accessors) for i in range(3)],
        }
        assert box_error(self_bounds, raw_mesh_bounds) < POSITION_TOL, key
        center_error = max(abs((lo + hi) / 2) for lo, hi in zip(sub_bounds["min"], sub_bounds["max"]))
        assert center_error < POSITION_TOL, (key, center_error)
        assert triangles(obj) == sum(primitive_triangles(doc, p) for p in selected_primitives)
        bindings = []
        for p in selected_primitives:
            mat = doc["materials"][p["material"]]
            linear_color = mat["pbrMetallicRoughness"]["baseColorFactor"]
            srgb = [12.92*c if c <= .0031308 else 1.055*c**(1/2.4)-.055 for c in linear_color[:3]]
            bindings.append({"material_name": mat["name"], "base_color_linear_rgba": linear_color,
                             "srgb_hex": "#" + "".join(f"{round(c*255+1e-7):02X}" for c in srgb)})
        records[key] = {
            "specimen_id": "animal-cell", "instance_id": key, "anatomy_type_id": anatomy_id,
            "english_name": DISPLAY_NAMES.get(key, CONTENT[anatomy_id]["english_name"]),
            "visual_color_name": VISUAL_COLORS[key], "material_colors": bindings,
            "parent_node": obj.parent.name,
            "parent_instance_id": obj.parent.name if obj.parent.name in ANATOMY else None,
            "mesh_binding": {"node_name": key, "gltf_node_index": index,
                             "gltf_mesh_index": node["mesh"],
                             "gltf_mesh_name": doc["meshes"][node["mesh"]]["name"]},
            "original_local_transform": as_glb,
            "original_local_transform_blender": blender_trs(obj.matrix_local),
            "local_bounds": sub_bounds, "own_mesh_local_bounds": raw_mesh_bounds,
            "selectable": bool(node["extras"]["selectable"]),
            "extractable": bool(node["extras"]["extractable"]),
            "supports_detailed_inspection": bool(node["extras"]["detailed_inspection"]),
            "associated_child_instances": [child.name for child in obj.children],
            "related_instance_ids": [other for other in ANATOMY
                                     if other != key and ANATOMY[other] in
                                     CONTENT[anatomy_id]["related_anatomy_type_ids"]],
            "triangles": triangles(obj),
            "pivot_max_center_error": center_error,
        }

    components = {}
    if verify_components:
        for key in MITO_IDS:
            islands = component_materials(scene_objects[key])
            assert islands.count(["Coral mitochondria"]) == 1
            assert islands.count(["Peach cristae"]) == 8 and len(islands) == 9
            components[key] = {"envelope_islands": 1, "rim_and_crista_islands": 8,
                               "expected_crista_folds": 7, "materials_verified": True}
        assert len(component_materials(scene_objects["centrioles"])) == 18

    bounds = scene_bounds([scene_objects[key] for key in ANATOMY])
    world_pose = {key: obj.matrix_world.copy() for key, obj in scene_objects.items()}
    return records, bounds, components, world_pose, scene_objects


def integrity_check():
    baseline = read_json(SCRIPTS / "source_baseline.json")
    changed = []
    missing = []
    for file in baseline:
        path = REPO / file["path"]
        if not path.is_file():
            missing.append(file["path"])
        elif hashlib.sha256(path.read_bytes()).hexdigest() != file["sha256"]:
            changed.append(file["path"])
    actual = {path.relative_to(REPO).as_posix() for path in REPO.rglob("*")
              if path.is_file() and PACKAGE not in path.parents}
    unexpected = sorted(actual - {file["path"] for file in baseline})
    assert not (changed or missing or unexpected), (changed, missing, unexpected)
    return {"files_checked": len(baseline), "changed": changed, "missing": missing,
            "added_outside_delivery": unexpected}


def write_metadata(nodes, records, bounds, hero, preview):
    dimensions = [hi - lo for lo, hi in zip(bounds["min"], bounds["max"])]
    recipe = {
        "width_meters": .32,
        "root_uniform_scale": .32 / dimensions[0],
        "display_size_meters_blender_xyz": [d * .32 / dimensions[0] for d in dimensions],
        "instructions": "Apply scale once at the specimen root. Keep authored child transforms. With meter-to-centimeter import, the same unitless factor gives a width of 32 cm. Verify scale after importing.",
    }
    specimen = {
        "id": "animal-cell", "english_name": "Animal cell",
        "description": "An illustrated cutaway of a nucleated animal cell.",
        "scope": "The teaching cutaway exaggerates sizes and colors. Lysosomes and peroxisomes are omitted.",
        "scene_root": {"name": ROOT_ID, "gltf_node_index": nodes[ROOT_ID][0]},
        "assets": {"blender": "models/animal-cell.blend", "hero_glb": "models/animal-cell.glb",
                   "gallery_preview_glb": "models/animal-cell-preview.glb"},
        "asset_stats": {"hero_glb": hero, "preview_glb": preview},
        "coordinates": {
            "blender": "Right-handed Z-up, instructional source units",
            "gltf": "Right-handed Y-up. Blender (x,y,z) maps to glTF (x,z,-y). The source uses illustrative units at 1:1 numerical export.",
            "blender_to_gltf_reference": "https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#coordinate-system-and-units",
            "extent_blender_xyz": dimensions,
            "extent_gltf_xyz": [dimensions[0], dimensions[2], dimensions[1]],
            "bounds_blender": bounds,
            "recommended_display": recipe,
        },
        "source_files": ["animal-cell.blend", "build_animal_detailed.py",
                         "asset-audit/organelle_manifest.json", "LICENSE"],
        "instance_ids": list(records),
    }
    write_json(PACKAGE / "metadata/specimens.json", {"schema_version": 1, "specimens": [specimen]})
    anatomy = {}
    for key, fields in CONTENT.items():
        entry = dict(fields)
        audit_id = entry.pop("audit_id")
        entry["source_references"] = [
            {"path": "asset-audit/organelle_manifest.json", "entry": f"animal-cell:{audit_id}"},
            {"path": "build_animal_detailed.py", "entry": audit_id},
            {"path": "README.md", "entry": "Animal Cell teaching scope"},
        ]
        anatomy[key] = entry
    write_json(PACKAGE / "metadata/anatomy.json", {"schema_version": 1, "anatomy_by_id": anatomy})
    write_json(PACKAGE / "metadata/instances.json", {
        "schema_version": 1,
        "binding": "Hero GLB. Resolve by specimen root and node name, with glTF extras as optional confirmation. Preview shares names, but uses separate node indices and simplified bounds.",
        "coordinates": "Parent-local glTF Y-up authoring scale and x,y,z,w rotation. local_bounds is relative to the instance node and encloses its movable subtree. own_mesh_local_bounds measures its own geometry only.",
        "shared_knowledge_join": "Join anatomy_type_id to anatomy.json#anatomy_by_id for shared synonyms, shape, biological function, facts and source references.",
        "restore": "Reattach the node to parent_node, then assign its saved local position, quaternion and scale to restore the authored pose. Use transforms converted into the consuming engine's basis and units. Resolve spatial directions from the active viewer at runtime.",
        "instances": list(records.values()),
    })


def main():
    source, colors = source_checks()
    original_glb = REPO / "public/animal-cell.glb"
    original_doc = read_glb(original_glb)
    hero_path = MODELS / "animal-cell.glb"
    preview_path = MODELS / "animal-cell-preview.glb"
    hero_doc = read_glb(hero_path)
    preview_doc = read_glb(preview_path)
    nodes = validate_structure(hero_doc, colors, source["category_materials"])
    preview_nodes = validate_structure(preview_doc, colors, source["category_materials"])
    hero_stats = glb_stats(hero_doc, hero_path)
    preview_stats = glb_stats(preview_doc, preview_path)
    assert 60000 <= hero_stats["triangles"] <= 80000
    assert preview_stats["triangles"] < hero_stats["triangles"] * .5

    hero_blend = MODELS / "animal-cell.blend"
    bpy.ops.wm.open_mainfile(filepath=str(hero_blend), load_ui=False)
    _, _, components, blend_pose, hero_objects = inspect_scene(hero_doc, nodes, True)
    blend_vertices = sum(len(hero_objects[key].data.vertices) for key in ANATOMY)
    records_by_variant = {}
    imported_tests = {}
    highlight_tests = {}
    max_pose_delta = 0
    for variant, path, doc, node_map in [
            ("hero", hero_path, hero_doc, nodes), ("preview", preview_path, preview_doc, preview_nodes)]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(path))
        records, bounds, _, pose, objects = inspect_scene(doc, node_map)
        records_by_variant[variant] = (records, bounds)
        if variant == "hero":
            max_pose_delta = max(matrix_error(pose[key], blend_pose[key]) for key in pose)
            assert max_pose_delta < MATRIX_TOL
        imported_tests[variant] = manipulation_checks(objects, node_map)
        highlight_tests[variant] = highlight_check(objects)

    records, bounds = records_by_variant["hero"]
    assert box_error(source["bounds_blender"], bounds) < .05
    assert set(source["triangle_breakdown"]) == {node["extras"]["organelle"]
                                                for _, node in nodes.values() if "mesh" in node}
    write_metadata(nodes, records, bounds, hero_stats, preview_stats)
    report = {
        "schema_version": 1, "date": "2026-12-04", "blender_version": bpy.app.version_string,
        "source_blend": source, "source_glb": glb_stats(original_doc, original_glb),
        "prepared_blend": {"bytes": hero_blend.stat().st_size, "vertices": blend_vertices,
                           "mesh_objects": len(records), "scene_objects": len(nodes),
                           "triangles": hero_stats["triangles"], "materials": len(colors),
                           "bounds_blender": bounds},
        "hero_glb": hero_stats, "preview_glb": preview_stats,
        "hero_instance_triangles": {key: record["triangles"] for key, record in records.items()},
        "verified_category_ids": sorted(source["triangle_breakdown"]),
        "mitochondria_component_checks": components, "centriole_tube_islands": 18,
        "category_material_bindings_and_exact_source_base_colors_verified": True,
        "mesh_bounds_verified_against_gltf_accessors": True,
        "node_names_extras_and_hierarchy_verified": True,
        "hero_blend_vs_glb_reimport_pose_max_abs_error": max_pose_delta,
        "glb_reimport_and_manipulation": imported_tests,
        "isolated_material_override_verified": highlight_tests,
        "preservation": integrity_check(),
        "engine_validation_scope": "Blender and GLB only",
        "geometry_checks_passed": True,
    }
    write_json(PACKAGE / "validation.json", report)
    print("ASSET_VALIDATION_PASSED", hero_stats, preview_stats, flush=True)


if __name__ == "__main__":
    main()

