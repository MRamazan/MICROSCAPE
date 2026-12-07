# MICROVERSE animal cell asset preparation

4 December 2026

The animal-cell hero has **79,942 triangles**, an **80.2% reduction** from Cell Atelier's 403,244 triangles. The 27,150-triangle preview keeps the same named anatomy and is intended for gallery use. Both preserve the cutaway, the original 12 base colors, and the four recognizable coral mitochondria.

[Hero Blender file](models/animal-cell.blend) · [Hero GLB](models/animal-cell.glb) · [Gallery preview GLB](models/animal-cell-preview.glb) · [Four-view comparison](renders/comparison.png) · [Validation results](validation.json)

## Size and geometry

| Asset | Triangles | Materials | Anatomy meshes | Scene objects or GLB nodes | GLB material primitives | Bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original Blender | 403,244 | 12 | 11 | 15 | — | 5,697,917 |
| Original GLB | 403,244 | 12 | 11 | 11 | 14 | 9,780,956 |
| Prepared Blender | 79,942 | 12 | 15 | 16 | — | 1,066,087 |
| Prepared hero GLB | 79,942 | 12 | 15 | 16 | 21 | 1,424,936 |
| Gallery preview GLB | 27,150 | 12 | 15 | 16 | 21 | 500,580 |

The hero GLB is 85.4% smaller than the original. Its primitive count rose from 14 to 21 because the internal structures are independently addressable and each mitochondrion keeps two material regions. The preview reduces geometry and file size while retaining those material primitives. Primitive counts describe the exported file. They cannot measure rendering passes, frame rate or power use on SPECS.

| Original category | Original triangles | Hero triangles | Visible result |
| --- | ---: | ---: | --- |
| Membrane | 75,280 | 12,076 | Rounded cut rim retained, with fewer small bumps and surface folds |
| Cytoplasm | 4,224 | 2,086 | Blue interior profile retained |
| Nucleus and nucleolus | 26,168 | 9,464 | Recognizable cutaway and dark nucleolus, with fewer decorative pores and chromatin threads |
| ER | 71,088 | 17,208 | Nine rough ER sheets and ten smooth tubules retained, with lower tessellation |
| Golgi apparatus | 54,424 | 8,532 | Seven recognizable folded sacs and fewer associated vesicles |
| Mitochondria | 59,392 | 14,640 | Four complete, independently addressable organelles at 3,660 triangles each |
| Cytoskeleton | 57,600 | 7,344 | 36 of the original 75 filaments retain the branching visual texture |
| Vesicles | 13,992 | 3,360 | Lower particle count and simpler spheres |
| Ribosomes | 40,788 | 4,944 | Fewer particles, grouped into free and ER-bound populations |
| Centrioles | 288 | 288 | Both roughly perpendicular tube bundles retained |

The adapted generator preserves the source placement formulas, four mitochondrial poses, material names and base colors. It uses lower procedural sample counts for curved surfaces and chooses deterministic subsets from the source feature placements. The tiny openings at the base of the generated bowls have been capped. The wide instructional cut edges remain open. This uses procedural retessellation and detail removal throughout. Material roughness increases from the original 0.42 to 0.47–0.55 to soften highlights. Both exports use opaque, double-sided metallic-roughness materials, with no textures, external dependencies or required glTF extensions. The studio lights and backdrop color exist only in the review scenes.

## Instance hierarchy and restore poses

~~~
animal_cell
├── membrane
├── cytoplasm
├── nucleus
│   └── nucleolus
├── er
│   └── ribosomes_er
├── golgi
├── mitochondrion_01
├── mitochondrion_02
├── mitochondrion_03
├── mitochondrion_04
├── centrioles
├── fibers
├── ribosomes_free
└── vesicles
~~~

Each mitochondrial object owns its envelope, rim and seven cristae folds. The build assigns these pieces to the biological instance before joining them. The four IDs follow generation order and do not encode viewer-relative positions. Moving the nucleus carries the nucleolus, which remains independently identifiable. Moving the ER carries the ribosomes attached to its sheets.

There are 14 selectable targets, including nine extractable assemblies. The membrane, nucleus, ER, Golgi, centriole pair, and four mitochondria can be extracted. The nucleolus is a selectable child for inspection and the distributed particles and filaments are selectable as groups. Cytoplasm is a contextual mesh. Each pivot is centered on the local bounds of its movable assembly, including any descendants. Mitochondrial pivots use the original orientation of each organelle's long axis.

The instance metadata stores the original parent and parent-local translation, quaternion and scale. It also stores the own-mesh and subtree bounding boxes. In a consuming engine, reattach an extracted part to the saved parent and restore its local transform in the engine's coordinate system. Use the converted subtree bounds for inspection or simplified picking proxies. Use a per-instance material override or a separate highlight pass when selecting one mitochondrion.

## Semantic metadata

[Specimens](metadata/specimens.json) maps the source, model variants, root node and unit convention. [Instances](metadata/instances.json) maps the stable names, parent bindings, appearance, bounds, poses, and interaction flags for the hero. [Anatomy](metadata/anatomy.json) holds shared English teaching entries with synonyms, shape, function, related structures and source references. Join on the anatomy type ID so the four mitochondria share one biological entry. The two ribosome groups also share a knowledge entry.

The centrioles entry correctly describes a pair and identifies the tube bundles as simplified. The teaching notes describe form and relationships without assigning viewer-relative positions. Both GLBs carry semantic extras. Stable scene names and this companion metadata allow lookup even if an importer discards those extras. The preview preserves IDs and hierarchy and has its own mesh bounds. Use the hero for detailed inspection and use each file's own node indices if addressing glTF by index.

## Axes and display scale

The model dimensions are **6.797 × 5.834 × 2.155** illustrative source units in Blender X, Y, Z. Blender is Z-up. The GLBs use glTF Y-up and convert Blender (x, y, z) to (x, z, −y). The exported numbers preserve source scale. glTF defines its distance unit as meters, so set an explicit teaching scale. [glTF coordinate and unit specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#coordinate-system-and-units)

For a tabletop specimen about **32 × 27.5 × 10.1 cm** in width, depth and height, apply a single uniform multiplier of **0.0470773** to the specimen root and keep its child-local transforms. The same multiplier produces a 32 cm width if the importer converts meters to centimeters. Measure the result after import. [Lens Studio glTF import options](https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/gltf-import)

## Visual review and validation

The comparison sheet shows the original Blender source on the left and the reimported hero GLB on the right. Each pair uses the same fixed orthographic camera, framing, three area lights and Cycles settings. The 1,600 × 1,200 renders show the closest match in the main silhouette and largest organelle forms. The clearest differences are fewer surface bumps, a less crowded cytoskeleton and simpler particles. Some faceting remains when small details are viewed at close range. The close-up preserves all four ovals and their folds. The extraction view moves and rotates mitochondrion 03 outside the cell while the other three stay in place.

| View | Original | Hero |
| --- | --- | --- |
| Front, from Blender −Y | [Original](renders/before-front.png) | [Hero](renders/after-front.png) |
| Top, from Blender +Z | [Original](renders/before-top.png) | [Hero](renders/after-top.png) |
| Side, from Blender +X | [Original](renders/before-side.png) | [Hero](renders/after-side.png) |
| Three-quarter | [Original](renders/before-three-quarter.png) | [Hero](renders/after-three-quarter.png) |

[Four mitochondria close-up](renders/mitochondria-close-up.png) · [One mitochondrion extracted](renders/mitochondrion-extracted.png)

| Check | Result |
| --- | --- |
| Source anatomy and material assignments | All 11 original anatomy categories, all 12 material names and their original base colors matched. Each mitochondrial envelope and all eight rim/fold components were accounted for. |
| Scene and metadata | All 15 mesh bindings, semantic IDs, parents and local mesh bounds matched the GLB. All metadata IDs and source-reference paths resolved. |
| Independent manipulation and restore | Both GLBs reimported into Blender. In each, all 14 selectable parts were translated, rotated and scaled in memory. All nine extractable assemblies were also reparented temporarily. Only the target and its intended children moved. The maximum hero world-matrix restore error was 8.2 × 10⁻⁸. |
| Highlight isolation | A temporary material override changed one mitochondrion while the siblings kept their original shared material. The override was removed. |
| Images and preservation | All ten full-resolution images decoded. SHA-256 matched all 223 files in the pre-phase workspace baseline, including the first audit. The delivered LICENSE matches the original MIT license byte for byte. |

The 60–80k triangle target is a planning budget. Device performance, imported materials and picking behavior still need review on SPECS. The models use illustrative scale and simplified substructures. The plant cell is reserved for the next review phase. Its generator already constructs each chloroplast and mitochondrion in an outer instance loop. That loop is the place to assign IDs and retain each envelope, grana, lamella or crista assembly before joining by instance.

## Reproduce in Blender

Use Blender 5.3 in background mode from the repository root. All outputs go to the MICROVERSE asset directory.

~~~
blender --background --factory-startup --python-exit-code 1 --python microverse-assets/scripts/prepare_animal.py
blender --background --factory-startup --python-exit-code 1 --python microverse-assets/scripts/validate_animal.py
blender --background --factory-startup --python-exit-code 1 --python microverse-assets/scripts/render_review.py
<Blender bundled Python> microverse-assets/scripts/finish_review.py
~~~

The original animal-cell Blender file supplies the before render, source measurements and palette checks. The original detailed modeling script supplies the procedural design. The first audit supplies the anatomy mapping and teaching scope. [Cell Atelier MIT attribution](LICENSE)

