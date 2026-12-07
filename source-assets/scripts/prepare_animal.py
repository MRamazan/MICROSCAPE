"""MICROVERSE adaptation of Cell Atelier's build_animal_detailed.py (MIT).

Run with Blender in background mode. Builds the hero and a preview from
the same anatomy and placements, using different procedural resolutions.
"""
import math
import random
import warnings
from pathlib import Path

import bpy
from mathutils import Vector

warnings.filterwarnings("ignore", category=DeprecationWarning)
OUTPUT = Path(__file__).resolve().parents[1] / "models"
TAU = math.tau
ROOT_ID = "animal_cell"
MITO_POSITIONS = [
    ("mitochondrion_01", -1.85, 1.05, .03, .4),
    ("mitochondrion_02", 1.98, .45, .03, 1.1),
    ("mitochondrion_03", 1.45, -1.32, .01, -.5),
    ("mitochondrion_04", -.1, -1.9, -.12, .2),
]
# Original sRGB palette and material names. Moderate roughness keeps colors
# distinct while reducing the strongest plastic-like highlights.
PALETTE = {
    "membrane": ("Lavender membrane", (.40, .30, .65), .49),
    "cytoplasm": ("Blue cytoplasm", (.20, .36, .49), .55),
    "nucleus": ("Violet nucleus", (.43, .11, .62), .49),
    "nucleolus": ("Deep violet nucleolus", (.25, .035, .40), .47),
    "er": ("Purple endoplasmic reticulum", (.38, .18, .57), .48),
    "golgi": ("Rose Golgi apparatus", (.76, .30, .47), .48),
    "mitochondria": ("Coral mitochondria", (.71, .19, .15), .48),
    "cristae": ("Peach cristae", (.98, .52, .40), .48),
    "fibers": ("Powder blue cytoskeleton", (.45, .67, .76), .51),
    "vesicles": ("Golden vesicles", (.92, .66, .22), .49),
    "ribosomes": ("Pale ribosomes", (.76, .57, .85), .50),
    "centrioles": ("Ochre centrioles", (.89, .58, .14), .48),
}
ANATOMY = {
    "membrane": "plasma-membrane", "cytoplasm": "cytoplasm",
    "nucleus": "nucleus", "nucleolus": "nucleolus", "er": "endoplasmic-reticulum",
    "golgi": "golgi-apparatus", "fibers": "cytoskeleton", "vesicles": "vesicle",
    "centrioles": "centriole", "ribosomes_free": "ribosome", "ribosomes_er": "ribosome",
    **{entry[0]: "mitochondrion" for entry in MITO_POSITIONS},
}
EXTRACTABLE = {"membrane", "nucleus", "er", "golgi", "centrioles",
               *(entry[0] for entry in MITO_POSITIONS)}
PARENTS = {"nucleolus": "nucleus", "ribosomes_er": "er"}
PROFILES = {
    "hero": dict(
        outer=(16, 80), interior=(14, 72), rim=104, rim_bevel=2,
        nuclear=(14, 64), nuclear_rim=72, chromatin=(7, 25), pores=(16, 8),
        er=(44, 2, 1), golgi=(24, 3, 1), er_tube=24,
        mito=(8, 40), mito_rim=48, mito_fold=13, mito_bevel=2,
        fibers=(36, 17), folds=(10, 20), bumps=(27, 16),
        attached_spacing=14, free_particles=(20, 28), golgi_vesicles=12,
    ),
    "preview": dict(
        outer=(8, 48), interior=(8, 48), rim=58, rim_bevel=1,
        nuclear=(8, 36), nuclear_rim=44, chromatin=(4, 15), pores=(8, 5),
        er=(19, 2, 0), golgi=(14, 2, 0), er_tube=11,
        mito=(5, 22), mito_rim=28, mito_fold=8, mito_bevel=1,
        fibers=(21, 10), folds=(4, 10), bumps=(0, 8),
        attached_spacing=24, free_particles=(9, 14), golgi_vesicles=6,
    ),
}


def evenly_spaced_indices(total, count):
    """Choose from the source list without changing its random sequence."""
    return {int((index + .5) * total / count) for index in range(count)}


def sampled(segments, fn, closed=False):
    return [fn(index / segments) for index in range(segments + (not closed))]


def linear(srgb):
    return srgb / 12.92 if srgb <= .04045 else ((srgb + .055) / 1.055) ** 2.4


class CellBuilder:
    def __init__(self, profile):
        self.profile = PROFILES[profile]
        self.preview = profile == "preview"
        self.random = random.Random(42)
        self.groups = {}
        self.materials = {}
        for key, (name, srgb, roughness) in PALETTE.items():
            material = bpy.data.materials.new(name)
            material.use_nodes = True
            material.diffuse_color = (*map(linear, srgb), 1)
            shader = material.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value = material.diffuse_color
            shader.inputs["Roughness"].default_value = roughness
            self.materials[key] = material

    def keep(self, obj, instance_id, material):
        obj.data.materials.append(self.materials[material or instance_id])
        self.groups.setdefault(instance_id, []).append(obj)
        if obj.type == "MESH":
            for face in obj.data.polygons:
                face.use_smooth = True
        return obj

    def mesh(self, instance_id, vertices, faces, material=None):
        mesh = bpy.data.meshes.new(instance_id)
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(instance_id, mesh)
        bpy.context.collection.objects.link(obj)
        return self.keep(obj, instance_id, material)

    def ball(self, instance_id, loc, size, tessellation, material=None):
        segments, rings = tessellation
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=segments, ring_count=rings, location=loc)
        obj = bpy.context.object
        obj.scale = size
        return self.keep(obj, instance_id, material)

    def tube(self, instance_id, points, radius, material=None, bevel=1, closed=False):
        curve = bpy.data.curves.new(instance_id, "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = radius
        curve.bevel_resolution = bevel
        spline = curve.splines.new("POLY")
        spline.points.add(len(points) - 1)
        for point, xyz in zip(spline.points, points):
            point.co = (*xyz, 1)
        spline.use_cyclic_u = closed
        spline.use_smooth = True
        obj = bpy.data.objects.new(instance_id, curve)
        bpy.context.collection.objects.link(obj)
        return self.keep(obj, instance_id, material)

    def bowl(self, instance_id, radius, depth, tessellation, center=(0, 0, 0),
             material=None, thickness=None):
        rings, sides = tessellation
        vertices = []
        for j in range(rings + 1):
            a = .018 + (math.pi / 2 - .018) * j / rings
            for i in range(sides):
                t = TAU * i / sides
                w = 1 + .035 * math.sin(5 * t) + .022 * math.sin(9 * t)
                vertices.append((center[0] + radius * math.sin(a) * math.cos(t) * w,
                                 center[1] + radius * .87 * math.sin(a) * math.sin(t) * w,
                                 center[2] - depth * math.cos(a)))
        faces = []
        for j in range(rings):
            for i in range(sides):
                a = j * sides + i
                b = j * sides + (i + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        # Cap the tiny starting ring at the base. The wide teaching cut stays open.
        faces.append(tuple(reversed(range(sides))))
        obj = self.mesh(instance_id, vertices, faces, material)
        if thickness is not None:
            obj.modifiers.new("Cut edge thickness", "SOLIDIFY").thickness = thickness
        return obj

    def sheet(self, key, center, radius, height, start, end, phase, width):
        length_steps, width_steps, rim_bevel = self.profile[key]
        stride = width_steps + 1
        vertices = []
        for i in range(length_steps + 1):
            t = start + (end - start) * i / length_steps
            for j in range(stride):
                u = j / width_steps
                r = radius + width * (u - .5) + .06 * math.sin(t * 8 + phase)
                z = height + .08 * math.sin(t * 7 + phase) + .04 * math.sin(u * math.pi)
                vertices.append((center[0] + r * math.cos(t), center[1] + r * .8 * math.sin(t), z))
        faces = [
            (a, a + 1, a + stride + 1, a + stride)
            for i in range(length_steps) for j in range(width_steps)
            for a in [i * stride + j]
        ]
        obj = self.mesh(key, vertices, faces)
        obj.modifiers.new("Cisterna thickness", "SOLIDIFY").thickness = .035
        for side in (0, width_steps):
            self.tube(key, vertices[side::stride], .024, bevel=rim_bevel)

    def boundary_and_nucleus(self):
        p = self.profile
        self.bowl("membrane", 3.22, 1.15, p["outer"], thickness=.065)
        self.bowl("cytoplasm", 3.10, 1.04, p["interior"], (0, 0, .04))

        def rim(u):
            t = TAU * u
            r = 3.22 * (1 + .035 * math.sin(5 * t) + .022 * math.sin(9 * t))
            return r * math.cos(t), r * .87 * math.sin(t), 0
        self.tube("membrane", sampled(p["rim"], rim, True), .075,
                  bevel=p["rim_bevel"], closed=True)
        self.bowl("nucleus", .96, .90, p["nuclear"], (.25, .80, .95), thickness=.035)
        self.tube("nucleus", sampled(p["nuclear_rim"], lambda u: (
            .25 + .96 * math.cos(TAU * u), .8 + .835 * math.sin(TAU * u), .95), True),
            .055, bevel=p["rim_bevel"], closed=True)
        self.ball("nucleolus", (.25, .8, .62), (.37, .34, .34),
                  (16, 8) if self.preview else (28, 16))
        loops, resolution = p["chromatin"]
        for k in sorted(evenly_spaced_indices(12, loops)):
            def chromatin(u):
                t = TAU * u
                r = .48 + k * .031 + .03 * math.sin(t * 5 + k)
                return (.25 + r * math.cos(t), .8 + .87 * r * math.sin(t),
                        .975 - .90 * math.sqrt(max(.01, 1 - (r / .96) ** 2)))
            self.tube("nucleus", sampled(resolution, chromatin, True), .012,
                      "nucleolus", bevel=0 if self.preview else 1, closed=True)
        pores, resolution = p["pores"]
        for k in sorted(evenly_spaced_indices(26, pores)):
            t = k * TAU / 26
            self.tube("nucleus", sampled(resolution, lambda u: (
                .25 + (.93 + .04 * math.cos(TAU * u)) * math.cos(t),
                .8 + (.80 + .04 * math.cos(TAU * u)) * math.sin(t),
                .95 + .04 * math.sin(TAU * u)), True), .014, "nucleolus",
                bevel=0 if self.preview else 1, closed=True)

    def er_and_golgi(self):
        p = self.profile
        particle = (6, 4) if self.preview else (7, 4)
        for k in range(9):
            self.sheet("er", (.25, .8), 1 + k * .065, .62 - k * .115,
                       -.15, math.pi * 1.68 - .15, k, .32)
            for i in range(0, 101, p["attached_spacing"]):
                t = -.15 + i / 100 * math.pi * 1.68
                radius = 1 + k * .065 + .05 * math.sin(t * 9 + k)
                self.ball("ribosomes_er", (.25 + radius * math.cos(t),
                          .8 + radius * .79 * math.sin(t),
                          .705 - k * .115 + .06 * math.sin(t * 6)),
                          (.044,) * 3, particle, "ribosomes")
        for k in range(7):
            self.sheet("golgi", (-1.35, -.55), .55, .18 + k * .095,
                       -1.3, 1.3, k * .15, .42)
        included = evenly_spaced_indices(15, p["golgi_vesicles"])
        for i in range(15):
            loc = (-1.5 + self.random.uniform(-.5, .3),
                   -.65 + self.random.uniform(-.7, .8), self.random.uniform(-.1, .55))
            if i in included:
                self.ball("golgi", loc, (.08, .08, .09), (8, 5) if self.preview else (12, 7))
        for branch in range(10):
            self.tube("er", sampled(p["er_tube"], lambda u: (
                -1.15 - .95 * u + .09 * math.sin(u * TAU * 2 + branch),
                .55 - branch * .11 + .15 * math.sin(u * math.pi * 2 + branch * .5),
                .13 + .20 * u + .045 * math.sin(u * TAU * 3 + branch))),
                .04, "golgi", bevel=0 if self.preview else 1)

    def mitochondria(self):
        p = self.profile
        for key, x, y, z, angle in MITO_POSITIONS:
            def place(a, b, c):
                return (x + a * math.cos(angle) - b * math.sin(angle),
                        y + a * math.sin(angle) + b * math.cos(angle), z + c)
            envelope = self.bowl(key, 1, .28, p["mito"], material="mitochondria",
                                 thickness=.035)
            envelope.scale = (.66, .38 / .87, 1)
            envelope.location = (x, y, z + .18)
            envelope.rotation_euler.z = angle
            self.tube(key, sampled(p["mito_rim"], lambda u: place(
                .66 * math.cos(u * TAU), .38 * math.sin(u * TAU), .18), True),
                .035, "cristae", bevel=p["mito_bevel"], closed=True)
            for fold in range(7):
                xx = -.48 + fold * .16
                extent = .27 * math.sqrt(max(.1, 1 - (xx / .64) ** 2))
                self.tube(key, sampled(p["mito_fold"], lambda u: place(
                    xx + .035 * math.sin(u * TAU), -extent + 2 * extent * u,
                    -.04 + .18 * math.sin(u * math.pi))), .026, "cristae",
                    bevel=p["mito_bevel"])


    def filaments_and_particles(self):
        p = self.profile
        fiber_count, segments = p["fibers"]
        included = evenly_spaced_indices(75, fiber_count)
        for k in range(75):
            a = self.random.random() * TAU
            b = a + self.random.uniform(1, 3.5)
            if k not in included:
                continue
            def fiber(u):
                x = 2.87 * ((1 - u) * math.cos(a) + u * math.cos(b))
                y = 2.45 * ((1 - u) * math.sin(a) + u * math.sin(b))
                x += .1 * math.sin(u * TAU * 3 + k)
                y += .12 * math.sin(u * TAU * 2 + k)
                z = -.90 * math.sqrt(max(.01, 1 - (x / 3.1) ** 2 - (y / 2.75) ** 2)) + .07
                return x, y, z
            self.tube("fibers", sampled(segments, fiber), .015,
                      bevel=0 if self.preview else 1)

        included = evenly_spaced_indices(190, p["bumps"][0])
        for k in range(190):
            t = self.random.random() * TAU
            z = self.random.uniform(-1.05, -.08)
            if k in included:
                r = 3.22 * math.sqrt(max(.01, 1 - (z / 1.15) ** 2))
                w = 1 + .035 * math.sin(5 * t) + .022 * math.sin(9 * t)
                self.ball("membrane", (r * math.cos(t) * w, r * .87 * math.sin(t) * w, z),
                          (.03, .03, .027), (8, 4))
        free_particles = [[], []]
        for k in range(80):
            t = self.random.random() * TAU
            r = self.random.uniform(1.4, 2.85)
            z = -.77 * math.sqrt(max(.01, 1 - (r / 3.1) ** 2)) + .15
            radius = self.random.uniform(.035, .12)
            free_particles[bool(k % 3)].append(
                ((r * math.cos(t), r * .83 * math.sin(t), z), radius))
        for candidates, count, key, material in zip(
                free_particles, p["free_particles"],
                ("ribosomes_free", "vesicles"), ("ribosomes", "vesicles")):
            for index in sorted(evenly_spaced_indices(len(candidates), count)):
                loc, radius = candidates[index]
                self.ball(key, loc, (radius,) * 3, (8, 5) if self.preview else (12, 5 if key == "ribosomes_free" else 6), material)
        included = evenly_spaced_indices(34, p["bumps"][1])
        for k in range(34):
            t = k * TAU / 34
            z = self.random.uniform(-.65, -.10)
            if k in included:
                r = 3.22 * math.sqrt(1 - (z / 1.15) ** 2)
                self.ball("membrane", (r * math.cos(t), r * .87 * math.sin(t), z),
                          (.065, .065, .075), (10, 5))

        fold_count, segments = p["folds"]
        for k in sorted(evenly_spaced_indices(22, fold_count)):
            phase = k * TAU / 22
            def membrane_fold(u):
                a = .28 + u * 1.18
                t = phase + .06 * math.sin(a * 8 + k)
                r = 3.23 * math.sin(a) * (1 + .035 * math.sin(5*t) + .022 * math.sin(9*t))
                return r * math.cos(t), r * .87 * math.sin(t), -1.15 * math.cos(a)
            self.tube("membrane", sampled(segments, membrane_fold), .021,
                      bevel=0 if self.preview else 1)

    def centrioles(self):
        for k in range(9):
            t = k * TAU / 9
            x, y = .05 + .19 * math.cos(t), -.83 + .19 * math.sin(t)
            self.tube("centrioles", [(x, y, -.20), (x, y, .45)], .045, bevel=2)
            y, z = -.95 + .16 * math.cos(t), -.03 + .16 * math.sin(t)
            self.tube("centrioles", [(.3, y, z), (.88, y, z)], .038, bevel=2)

    def assemble(self):
        from mathutils import Matrix

        objects = {}
        for key, pieces in self.groups.items():
            bpy.ops.object.select_all(action="DESELECT")
            for piece in pieces:
                piece.select_set(True)
            bpy.context.view_layer.objects.active = pieces[0]
            bpy.ops.object.convert(target="MESH")
            if len(pieces) > 1:
                bpy.ops.object.join()
            obj = bpy.context.object
            obj.name = key
            obj.data.name = key + "_mesh"
            objects[key] = obj

        root = bpy.data.objects.new(ROOT_ID, None)
        bpy.context.collection.objects.link(root)
        root.empty_display_type = "PLAIN_AXES"
        root["specimen_id"] = "animal-cell"
        root["role"] = "specimen-root"
        bpy.context.view_layer.update()
        original_world = {key: obj.matrix_world.copy() for key, obj in objects.items()}
        pivots = {}
        mito_angles = {key: angle for key, _, _, _, angle in MITO_POSITIONS}
        # Project each group into its intended orientation before centering the
        # pivot. The nucleus and ER use their complete movable subtree bounds.
        for key, obj in objects.items():
            rotation = Matrix.Rotation(mito_angles.get(key, 0), 4, "Z")
            inverse_rotation = rotation.inverted()
            assembly = [key, *(child for child, parent in PARENTS.items() if parent == key)]
            points = [inverse_rotation @ original_world[member] @ vertex.co
                      for member in assembly for vertex in objects[member].data.vertices]
            midpoint = Vector([(min(p[i] for p in points) + max(p[i] for p in points)) / 2
                               for i in range(3)])
            pivot = Matrix.Translation(rotation @ midpoint) @ rotation
            obj.data.transform(pivot.inverted() @ original_world[key])
            obj.data.update()
            pivots[key] = pivot
        for key, obj in objects.items():
            obj.parent = objects[PARENTS[key]] if key in PARENTS else root
            parent_world = pivots[PARENTS[key]] if key in PARENTS else Matrix.Identity(4)
            obj.rotation_mode = "QUATERNION"
            obj.matrix_basis = parent_world.inverted() @ pivots[key]
            obj["instance_id"] = key
            obj["specimen_id"] = "animal-cell"
            obj["anatomy_type_id"] = ANATOMY[key]
            obj["organelle"] = ({"ribosomes_free": "ribosomes", "ribosomes_er": "ribosomes"}.get(
                key, "mitochondria" if key in mito_angles else key))
            obj["selectable"] = key != "cytoplasm"
            obj["extractable"] = key in EXTRACTABLE
            obj["detailed_inspection"] = key in EXTRACTABLE or key == "nucleolus"
        bpy.context.view_layer.update()
        return objects

    def build(self):
        self.boundary_and_nucleus()
        self.er_and_golgi()
        self.mitochondria()
        self.filaments_and_particles()
        self.centrioles()
        return self.assemble()


def build_variant(profile, basename):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.name = "Animal Cell"
    objects = CellBuilder(profile).build()
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = objects["nucleus"]
    # Default viewport emphasizes the same angle used for the render review.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                region = area.spaces.active.region_3d
                region.view_rotation = Vector((4, -7, 9)).to_track_quat("Z", "Y")
                region.view_distance = 11
                region.view_perspective = "ORTHO"
                area.spaces.active.shading.color_type = "MATERIAL"
    if profile == "hero":
        bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT / (basename + ".blend")),
                                    compress=True)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT / (basename + ".glb")),
                              export_format="GLB", export_extras=True,
                              export_texcoords=False, export_normals=True,
                              export_yup=True, export_animations=False,
                              export_cameras=False, export_lights=False)
    triangles = {}
    for key, obj in objects.items():
        obj.data.calc_loop_triangles()
        triangles[key] = len(obj.data.loop_triangles)
    print("PREPARED", profile, sum(triangles.values()), triangles, flush=True)


if __name__ == "__main__":
    build_variant("hero", "animal-cell")
    build_variant("preview", "animal-cell-preview")

