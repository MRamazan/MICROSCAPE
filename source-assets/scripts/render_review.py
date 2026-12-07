"""Render paired Blender/GLB views in a fixed studio without saving scenes."""
import sys
import warnings
from pathlib import Path

import bpy
from mathutils import Vector

warnings.filterwarnings("ignore", category=DeprecationWarning)

REPO = Path(__file__).resolve().parents[2]
PACKAGE = REPO / "microverse-assets"
DIRECTIONS = {"front": (0, -1, 0), "top": (0, 0, 1),
              "side": (1, 0, 0), "three-quarter": (4, -7, 9)}
STUDIO = [
    ("Key", (-4.4, -6.1, 10.9), 1950, 6, (1, .89, .79)),
    ("Fill", (6.8, -1, 4.4), 1280, 6.8, (.78, .88, 1)),
    ("Rim", (2, 6.8, 8.2), 2300, 4.5, (.9, .94, 1)),
]


def load(before):
    if before:
        bpy.ops.wm.open_mainfile(filepath=str(REPO / "animal-cell.blend"), load_ui=False)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(PACKAGE / "models/animal-cell.glb"))


def studio():
    scene = bpy.context.scene
    for obj in list(scene.objects):
        if obj.type in {"LIGHT", "CAMERA"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.cycles.adaptive_threshold = .025
    scene.cycles.seed = 31
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for backend in ["HIP", "OPTIX", "CUDA", "METAL", "ONEAPI"]:
        try:
            preferences.compute_device_type = backend
            preferences.get_devices()
            devices = [device for device in preferences.devices if device.type == backend]
        except (TypeError, RuntimeError, ValueError):
            continue
        if devices:
            for device in preferences.devices:
                device.use = device.type == backend
            scene.cycles.device = "GPU"
            print("Render device:", devices[0].name, flush=True)
            break
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.film_transparent = False
    scene.render.use_compositing = False
    scene.render.use_sequencer = False
    scene.world = bpy.data.worlds.new("Comparison world")
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs[0].default_value = (.16, .19, .24, 1)
    background.inputs[1].default_value = .45
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    for name, loc, power, size, color in STUDIO:
        bpy.ops.object.light_add(type="AREA", location=loc)
        obj = bpy.context.object
        obj.name = name
        obj.data.shape = "DISK"
        obj.data.energy = power
        obj.data.size = size
        obj.data.color = color
        obj.rotation_euler = (-obj.location).to_track_quat("-Z", "Y").to_euler()
    bpy.ops.object.camera_add()
    scene.camera = bpy.context.object
    scene.camera.data.type = "ORTHO"
    return scene


def render(scene, filename, direction, center, width):
    camera = scene.camera
    direction = Vector(direction).normalized()
    camera.location = Vector(center) + 15 * direction
    camera.rotation_euler = ((0, 0, 0) if direction.z == 1 else
                             (-direction).to_track_quat("-Z", "Y").to_euler())
    camera.data.ortho_scale = width
    scene.render.filepath = str(PACKAGE / "renders" / filename)
    bpy.ops.render.render(write_still=True)
    print("RENDERED", filename, flush=True)


def main():
    requested = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    for phase in requested or ["before", "after", "details"]:
        load(phase == "before")
        scene = studio()
        if phase != "details":
            for view, direction in DIRECTIONS.items():
                render(scene, f"{phase}-{view}.png", direction, (0, .12, -.08), 8.8)
        else:
            target = scene.objects["mitochondrion_03"]
            rest_pose = target.matrix_basis.copy()
            target.location = (4.65, 1.45, 1.0)
            target.rotation_quaternion.rotate(Vector((0, 0, 1)).rotation_difference(
                Vector((.12, -.28, .95))))
            render(scene, "mitochondrion-extracted.png", DIRECTIONS["three-quarter"],
                   (.8, .25, .05), 11.1)
            target.matrix_basis = rest_pose
            mitochondria = [scene.objects[f"mitochondrion_{i:02d}"] for i in range(1, 5)]
            for obj in scene.objects:
                if obj.type == "MESH":
                    obj.hide_render = obj not in mitochondria
            for obj, position in zip(mitochondria, [
                    (-.86, .62, .08), (.86, .62, .08),
                    (-.86, -.62, .08), (.86, -.62, .08)]):
                obj.location = position
            render(scene, "mitochondria-close-up.png", (1, -2, 7), (0, 0, .08), 3.84)


if __name__ == "__main__":
    main()

