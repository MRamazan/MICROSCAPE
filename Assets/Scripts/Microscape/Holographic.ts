import type { Button } from "UIKit.lspkg/Scripts/Components/Button/Button"
import { createChildSceneObjectWithParentLayer as child } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import { makeLines } from "./SpatialVisuals"

export const palette = {
    cyan: new vec4(0.396, 0.91, 0.949, 1),
    teal: new vec4(0.224, 0.839, 0.69, 1),
    violet: new vec4(0.706, 0.627, 1, 1),
    amber: new vec4(0.969, 0.765, 0.416, 1),
    ice: new vec4(0.98, 0.99, 1, 1),
    muted: new vec4(0.82, 0.89, 0.94, 1),
    glass: new vec4(0.035, 0.105, 0.17, 0.87),
    inspectionGlass: new vec4(0.027, 0.084, 0.126, 0.94),
}

export const motion = { focus: 0.105, reveal: 0.23, fade: 0.52 }

let displayFace: Font | null = null
let brandFace: Font | null = null
let instrumentFace: Font | null = null
let readingFace: Font | null = null
let controlFace: Font | null = null

export type InstrumentTextRole = "body" | "control" | "heading" | "brand" | "number"

export function applyInstrumentFont(text: Text | null, role: InstrumentTextRole = "control"): void {
    if (!text) return
    switch (role) {
        case "number": text.font = (instrumentFace ??= requireAsset("../../Fonts/IBM Plex Mono-500.ttf") as Font); break
        case "heading": text.font = (displayFace ??= requireAsset("../../Fonts/Space Grotesk-600.ttf") as Font); break
        case "brand": text.font = (brandFace ??= requireAsset("../../Fonts/Space Grotesk-700.ttf") as Font); break
        case "body": text.font = (readingFace ??= requireAsset("../../Fonts/Inter-500.ttf") as Font); break
        default: text.font = (controlFace ??= requireAsset("../../Fonts/Inter-600.ttf") as Font)
    }
    text.weight = role === "brand" ? 700 : role === "body" || role === "number" ? 500 : 600
    text.sizeToFit = false
    text.letterSpacing = 0
    text.lineSpacing = role === "body" ? 1.12 : 1
}

export function holoButton(button: Button): void {
    button.setVariant({ theme: "System3", shape: "Rectangle", style: "PrismGhost" })
    button.cornerRadius = 0.15
}

function alpha(color: vec4, amount: number): vec4 {
    return new vec4(color.x, color.y, color.z, color.w * amount)
}

const controlMaterials = new WeakMap<Material, Map<vec4, Material>>()

function controlInk(base: Material, color: vec4): Material {
    let inks = controlMaterials.get(base)
    if (!inks) { inks = new Map(); controlMaterials.set(base, inks) }
    const existing = inks.get(color)
    if (existing) return existing
    const ink = base.clone()
    ink.mainPass.baseColor = color
    ink.mainPass.blendMode = BlendMode.Normal
    ink.mainPass.depthWrite = false
    ink.mainPass.twoSided = true
    inks.set(color, ink)
    return ink
}

/** A protected label surface that leaves the existing UIKit collider and feedback in charge. */
export function holoControlPlate(parent: SceneObject, material: Material, width: number, height: number,
    accent = palette.cyan, fill = palette.glass, edgeOrder = -1) {
    const host = child("Instrument Control Plate", parent)
    const w = width / 2 - 0.07
    const h = height / 2 - 0.09
    const cut = Math.min(0.55, h * 0.34)
    const corners = [[-w + cut, -h], [w - cut, -h], [w, -h + cut], [w, h - cut],
        [w - cut, h], [-w + cut, h], [-w, h - cut], [-w, -h + cut]]
    const mesh = (name: string, vertices: number[], indices: number[], color: vec4, renderOrder = -1) => {
        const builder = new MeshBuilder([{ name: "position", components: 3 }])
        builder.topology = MeshTopology.Triangles
        builder.indexType = MeshIndexType.UInt16
        builder.appendVerticesInterleaved(vertices)
        builder.appendIndices(indices)
        const visual = child(name, host).createComponent("Component.RenderMeshVisual") as RenderMeshVisual
        visual.mesh = builder.getMesh()
        visual.mainMaterial = controlInk(material, color)
        visual.setRenderOrder(renderOrder)
        builder.updateMesh()
        return visual
    }
    mesh("Chamfered Glass", corners.flatMap(([x, y]) => [x, y, -0.23]),
        Array.from({ length: 6 }, (_, index) => [0, index + 1, index + 2]).flat(), fill)
    const rim = corners.flatMap(([x, y]) => [x, y, -0.17, x * (1 - 0.12 / w), y * (1 - 0.12 / h), -0.17])
    const edge = mesh("Luminous Boundary", rim, corners.flatMap((_, index) => {
        const a = index * 2
        const b = ((index + 1) % corners.length) * 2
        return [a, b, a + 1, a + 1, b, b + 1]
    }), accent, edgeOrder)
    let currentAccent = accent
    return { setAccent: (color: vec4) => {
        if (color === currentAccent) return
        currentAccent = color
        edge.mainMaterial = controlInk(material, color)
    } }
}

export function holoSurface(parent: SceneObject, name: string, material: Material, width: number, height: number,
    options: { accent?: vec4, depth?: number } = {}) {
    const host = child(name, parent)
    const accent = options.accent ?? palette.cyan
    const depth = options.depth ?? Math.min(1.28, width * 0.057)
    const halfWidth = width / 2
    const halfHeight = height / 2
    const cut = Math.min(0.82, height * 0.22)
    const edge = (x: number) => halfHeight - Math.max(0, Math.abs(x) - halfWidth + cut)
    const point = (x: number, y: number, lift = 0) => new vec3(x, y, -0.17 - depth * (x / halfWidth) ** 2 + lift)
    const columns = [-halfWidth, -halfWidth + cut, ...Array.from({ length: 13 }, (_, i) =>
        (i / 12 * 2 - 1) * (halfWidth - cut) * 0.93), halfWidth - cut, halfWidth]
    const builder = new MeshBuilder([{ name: "position", components: 3 }])
    builder.topology = MeshTopology.Triangles
    builder.indexType = MeshIndexType.UInt16
    const vertices = columns.flatMap(x => [-edge(x), edge(x)].flatMap(y => {
        const v = point(x, y)
        return [v.x, v.y, v.z]
    }))
    const indices = columns.slice(1).flatMap((_, i) => {
        const v = i * 2
        return [v, v + 2, v + 1, v + 1, v + 2, v + 3]
    })
    builder.appendVerticesInterleaved(vertices)
    builder.appendIndices(indices)
    const plate = host.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    plate.mesh = builder.getMesh()
    const fill = material.clone()
    fill.mainPass.blendMode = BlendMode.Normal
    fill.mainPass.depthWrite = false
    fill.mainPass.twoSided = true
    plate.mainMaterial = fill
    builder.updateMesh()

    const rails = makeLines(host, "Calibrated Edge Frame", material, accent, [
        columns.map(x => point(x, edge(x), 0.055)),
        columns.map(x => point(x, -edge(x), 0.055)),
        [point(-halfWidth, -edge(-halfWidth), 0.055), point(-halfWidth, -halfHeight * 0.32, 0.055)],
        [point(halfWidth, halfHeight * 0.30, 0.055), point(halfWidth, edge(halfWidth), 0.055)],
        [point(-halfWidth + cut, halfHeight + 0.14, 0.07), point(-halfWidth * 0.57, halfHeight + 0.14, 0.07)],
        [point(halfWidth * 0.58, -halfHeight - 0.13, 0.07), point(halfWidth - cut, -halfHeight - 0.13, 0.07)],
    ])
    rails.material.mainPass.blendMode = BlendMode.Normal
    rails.material.mainPass.depthWrite = false
    rails.material.mainPass.lineWidth = 2

    const edgeMesh = new MeshBuilder([{ name: "position", components: 3 }])
    edgeMesh.topology = MeshTopology.Triangles
    edgeMesh.indexType = MeshIndexType.UInt16
    const edgeVertices: number[] = []
    const edgeIndices: number[] = []
    const bar = (from: number, to: number, side: number): void => {
        const first = edgeVertices.length / 3
        for (const x of [from, to]) for (const inset of [0, Math.min(0.29, height * 0.072)]) {
            const vertex = point(x, side * (edge(x) - inset), 0.10)
            edgeVertices.push(vertex.x, vertex.y, vertex.z)
        }
        edgeIndices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3)
    }
    for (const side of [-1, 1]) {
        const start = side > 0 ? 1 : columns.length - 5
        for (let index = start; index < start + 3; index++) bar(columns[index], columns[index + 1], side)
    }
    edgeMesh.appendVerticesInterleaved(edgeVertices)
    edgeMesh.appendIndices(edgeIndices)
    const edgeVisual = child("Optical Edge Inserts", host).createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    edgeVisual.mesh = edgeMesh.getMesh()
    const edgeInk = fill.clone()
    edgeVisual.mainMaterial = edgeInk
    edgeMesh.updateMesh()

    let last = -1
    const setOpacity = (opacity: number): void => {
        if (Math.abs(last - opacity) < 0.001) return
        last = opacity
        host.enabled = opacity > 0
        fill.mainPass.baseColor = alpha(palette.glass, opacity)
        edgeInk.mainPass.baseColor = alpha(accent, opacity * 0.77)
        rails.material.mainPass.baseColor = alpha(accent, opacity * 0.91)
    }
    setOpacity(1)
    return { host, setOpacity }
}
