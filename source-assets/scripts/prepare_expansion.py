"""Prepare educational Cell Atelier models with Blender 5.3.

The originals are opened read-only. Copyright and license remain in
source-assets/LICENSE. The plant specimen preserves repeat identities.
"""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from audit_expansion import glb_inventory

PLANT_GROUPS = {
    "chloroplast": [(-2.13, .65), (-2.05, -1.28), (2.05, -.95), (2.02, .75), (-.66, -1.86)],
    "mitochondria": [(1.2, -1.95), (-1.98, 1.71)],
}
HERO_RATIOS = {"wall": .55, "membrane": .58, "chloroplast": .21, "mitochondria": .52,
               "er": .26, "golgi": .28, "vacuole": .55, "ribosomes": .43, "nucleus": .45}
GALLERY_RATIOS = {"wall": .25, "membrane": .28, "chloroplast": .10, "mitochondria": .22,
                  "er": .11, "golgi": .12, "vacuole": .24, "ribosomes": .23, "nucleus": .22}
OTHER_RATIOS = {"cyanobacterium": (.29, .13), "neuron": (.96, .43),
                "white-blood-cell": (.57, .27), "red-blood-cell": (.66, .29), "sperm-cell": (.76, .36)}


def load_original(path):
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.open_mainfile(filepath=str(path))
    bpy.context.preferences.filepaths.save_version = 0


def objects():
    return [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]


def adjust_mesh(obj, ratio):
    if ratio >= 1 or len(obj.data.polygons) < 24:
        return
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new("Educational LOD", "DECIMATE")
    modifier.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def reconstruct(obj, vertices, polygons, name):
    used = sorted({vertex for poly in polygons for vertex in poly.vertices})
    index_map = {old: index for index, old in enumerate(used)}
    extent = [vertices[i] for i in used]
    center = (Vector(tuple(min(v[a] for v in extent) for a in range(3))) +
              Vector(tuple(max(v[a] for v in extent) for a in range(3)))) / 2
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([vertices[i] - center for i in used], [],
                     [[index_map[i] for i in poly.vertices] for poly in polygons])
    for material in obj.data.materials:
        mesh.materials.append(material)
    for destination, source in zip(mesh.polygons, polygons):
        destination.material_index = source.material_index
        destination.use_smooth = source.use_smooth
    # Use only the source material slots that actually occur in this assembly.
    for slot in reversed(range(len(mesh.materials))):
        if not any(poly.material_index == slot for poly in mesh.polygons):
            mesh.materials.pop(index=slot)
    result = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(result)
    result.location = center
    return result


def plant_ready(ratios):
    root = bpy.data.objects.new("plant_cell", None)
    bpy.context.collection.objects.link(root)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bindings = {}
    originals = objects()
    for obj in originals:
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        key = str(obj.get("organelle", obj.name))
        vertices = [obj.matrix_world @ vertex.co for vertex in mesh.vertices]
        centers = PLANT_GROUPS.get(key)
        groups = [[] for _ in range(len(centers) if centers else 1)]
        for poly in mesh.polygons:
            if centers:
                center = sum((vertices[index] for index in poly.vertices), Vector()) / len(poly.vertices)
                destination = min(range(len(centers)), key=lambda i:
                                  (center.x - centers[i][0]) ** 2 + (center.y - centers[i][1]) ** 2)
            else:
                destination = 0
            groups[destination].append(poly)
        for index, group in enumerate(groups):
            if not group:
                raise ValueError(f"Missing {key} assembly {index + 1}")
            base = "mitochondrion" if key == "mitochondria" else key
            name = f"plant_{base}" + (f"_{index + 1:02d}" if centers else "")
            node = reconstruct(obj, vertices, group, name)
            node["organelle"] = name
            node.parent = root
            bindings[name] = node
        evaluated.to_mesh_clear()
    for obj in originals:
        bpy.data.objects.remove(obj, do_unlink=True)
    for name, node in bindings.items():
        key = next((group for group in PLANT_GROUPS
                    if name.startswith("plant_" + ("mitochondrion" if group == "mitochondria" else group) + "_")),
                   name.removeprefix("plant_"))
        adjust_mesh(node, ratios.get(key, .7) * (.86 if ratios is HERO_RATIOS else .67))
    bpy.context.view_layer.update()
    for child_name, parent_name in (("plant_nucleolus", "plant_nucleus"), ("plant_ribosomes", "plant_er")):
        node = bindings[child_name]
        world = node.matrix_world.copy()
        node.parent = bindings[parent_name]
        node.matrix_world = world
    return [root, *bindings.values()]


def export(nodes, path):
    bpy.ops.object.select_all(action="DESELECT")
    for node in nodes:
        node.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB",
                              export_extras=True, use_selection=True)
    return glb_inventory(path)


def render(path):
    bpy.context.view_layer.update()
    points = [obj.matrix_world @ Vector(corner) for obj in objects() for corner in obj.bound_box]
    low = Vector(tuple(min(v[a] for v in points) for a in range(3)))
    high = Vector(tuple(max(v[a] for v in points) for a in range(3)))
    center = (low + high) / 2
    span = max(high - low)
    scene = bpy.context.scene
    bpy.ops.object.camera_add(location=center + Vector((.4, -1, 1.45)) * span)
    scene.camera = bpy.context.object
    scene.camera.rotation_euler = (center - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera.data.type = "ORTHO"
    scene.camera.data.ortho_scale = span * 1.26
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.show_cavity = True
    shading.background_type = "WORLD"
    scene.world.color = (.10, .13, .17)
    scene.render.resolution_x = 900
    scene.render.resolution_y = 760
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    source, output, evidence = [Path(p).resolve() for p in args[:3]]
    output.mkdir(parents=True, exist_ok=True)
    evidence.mkdir(parents=True, exist_ok=True)
    for name in args[3:] or ["plant-cell"]:
        if name != "plant-cell" and name not in OTHER_RATIOS:
            raise ValueError(f"Unknown specimen {name}")
        records = {}
        original = source / f"{name}.blend"
        load_original(original)
        render(evidence / f"{name}-source.png")
        for suffix, level in (("", 0), ("-preview", 1)):
            load_original(original)
            if name == "plant-cell":
                nodes = plant_ready((HERO_RATIOS, GALLERY_RATIOS)[level])
            else:
                nodes = objects()
                for obj in nodes:
                    adjust_mesh(obj, OTHER_RATIOS[name][level])
                root = bpy.data.objects.new(name.replace("-", "_"), None)
                bpy.context.collection.objects.link(root)
                for obj in nodes:
                    if obj.parent is None:
                        obj.parent = root
                if name == "neuron":
                    nucleolus = next(obj for obj in nodes if obj.name == "nucleolus")
                    nucleus = next(obj for obj in nodes if obj.name == "nucleus")
                    bpy.context.view_layer.update()
                    world = nucleolus.matrix_world.copy()
                    nucleolus.parent = nucleus
                    nucleolus.matrix_world = world
                nodes = [root, *nodes]
            stem = name + suffix
            records["hero" if level == 0 else "gallery"] = export(nodes, output / f"{stem}.glb")
            if level == 0:
                bpy.ops.wm.save_as_mainfile(filepath=str(output / f"{stem}.blend"))
            render(evidence / f"{stem}-optimized.png")
        (evidence / f"{name}-prepared.json").write_text(json.dumps(records, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
