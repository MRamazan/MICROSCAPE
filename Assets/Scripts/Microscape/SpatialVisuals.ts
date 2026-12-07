import { createChildSceneObjectWithParentLayer } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"

export function makeLines(parent: SceneObject, name: string, material: Material, color: vec4,
    segments: readonly vec3[][], ribbonWidth = 0) {
    const host = createChildSceneObjectWithParentLayer(name, parent)
    const builder = new MeshBuilder([{ name: "position", components: 3 }])
    builder.topology = ribbonWidth ? MeshTopology.Triangles : MeshTopology.Lines
    builder.indexType = MeshIndexType.UInt16
    const verticesAt = (width: number, height: number): number[] => {
        const vertices: number[] = []
        const span = new vec3(width, height, 1)
        for (const segment of segments) {
            for (let i = 1; i < segment.length; i++) {
                const a = segment[i - 1].mult(span)
                const b = segment[i].mult(span)
                if (ribbonWidth) {
                    const direction = b.sub(a).normalize().uniformScale(ribbonWidth * 0.5)
                    const normal = new vec3(-direction.y, direction.x, 0)
                    const start = a.sub(direction)
                    const end = b.add(direction)
                    const corners = [start.add(normal), start.sub(normal), end.add(normal), end.sub(normal)]
                    for (const index of [0, 1, 2, 2, 1, 3]) {
                        const point = corners[index]
                        vertices.push(point.x, point.y, point.z)
                    }
                } else {
                    vertices.push(a.x, a.y, a.z, b.x, b.y, b.z)
                }
            }
        }
        return vertices
    }
    const vertices = verticesAt(1, 1)
    builder.appendVerticesInterleaved(vertices)
    builder.appendIndices(Array.from({ length: vertices.length / 3 }, (_, i) => i))
    const visual = host.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mesh = builder.getMesh()
    const tint = material.clone()
    tint.mainPass.baseColor = color
    if (ribbonWidth) tint.mainPass.twoSided = true
    visual.mainMaterial = tint
    builder.updateMesh()
    let lastWidth = 1
    let lastHeight = 1
    const resizeRibbon = ribbonWidth ? (width: number, height: number): void => {
        if (Math.abs(width - lastWidth) < 0.0005 && Math.abs(height - lastHeight) < 0.0005) return
        const updated = verticesAt(width, height)
        for (let index = 0; index < updated.length; index += 3) {
            builder.setVertexInterleaved(index / 3, updated.slice(index, index + 3))
        }
        builder.updateMesh()
        lastWidth = width
        lastHeight = height
    } : undefined
    return { host, material: tint, resizeRibbon }
}

export function ring(radius: number, start: number, end: number, y = 0): vec3[] {
    return Array.from({ length: 57 }, (_, index) => {
        const theta = start + (end - start) * index / 56
        return new vec3(radius * Math.sin(theta), y, radius * Math.cos(theta))
    })
}

export function arcBand(parent: SceneObject, name: string, material: Material, color: vec4,
    radius: number, width: number, start: number, end: number, y: number) {
    const host = createChildSceneObjectWithParentLayer(name, parent)
    const builder = new MeshBuilder([{ name: "position", components: 3 }])
    builder.topology = MeshTopology.Triangles
    builder.indexType = MeshIndexType.UInt16
    const count = Math.max(4, Math.ceil(Math.abs(end - start) * 11))
    const vertices = Array.from({ length: count + 1 }, (_, index) => {
        const angle = start + (end - start) * index / count
        return [radius - width / 2, radius + width / 2].flatMap(r => [Math.sin(angle) * r, y, Math.cos(angle) * r])
    }).flat()
    builder.appendVerticesInterleaved(vertices)
    builder.appendIndices(Array.from({ length: count }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat())
    const visual = host.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mesh = builder.getMesh()
    const tint = material.clone()
    tint.mainPass.baseColor = color
    tint.mainPass.blendMode = BlendMode.Normal
    tint.mainPass.depthWrite = false
    tint.mainPass.twoSided = true
    visual.mainMaterial = tint
    builder.updateMesh()
    return { host, material: tint }
}

export function makeConnector(parent: SceneObject, material: Material) {
    const host = createChildSceneObjectWithParentLayer("Annotation Leader", parent)
    const mesh = new MeshBuilder([{ name: "position", components: 3 }])
    mesh.topology = MeshTopology.Triangles
    mesh.indexType = MeshIndexType.UInt16
    mesh.appendVerticesInterleaved(new Array(27).fill(0))
    mesh.appendIndices([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 6, 7, 8])
    const visual = host.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mesh = mesh.getMesh()
    const ink = material.clone()
    ink.mainPass.blendMode = BlendMode.Normal
    ink.mainPass.depthWrite = false
    ink.mainPass.twoSided = true
    visual.mainMaterial = ink
    visual.setRenderOrder(-2)
    mesh.updateMesh()
    host.enabled = false
    let previousStart: vec3 | null = null
    let previousFinish: vec3 | null = null
    let previousViewer: vec3 | null = null
    return {
        host, material: ink,
        setPoints(start: vec3, bend: vec3, finish: vec3, viewer: vec3): void {
            if (previousStart && previousFinish && previousViewer && previousStart.distance(start) < 0.012
                && previousFinish.distance(finish) < 0.012 && previousViewer.distance(viewer) < 0.025) return
            previousStart = start
            previousFinish = finish
            previousViewer = viewer
            const toViewer = viewer.sub(finish).normalize()
            const shaft = finish.sub(bend)
            const projected = shaft.sub(toViewer.uniformScale(shaft.dot(toViewer)))
            const projectedLength = projected.length
            const forward = projectedLength > 0.01 ? projected.uniformScale(1 / projectedLength) : vec3.zero()
            const across = toViewer.cross(forward)
            const length = Math.min(1.18, projectedLength * 0.45)
            const base = finish.sub(forward.uniformScale(length))
            const stroke = across.uniformScale(0.125)
            const wing = across.uniformScale(length * 0.48)
            const vertices = [start.sub(stroke), start.add(stroke), bend.sub(stroke), bend.add(stroke),
                base.sub(stroke), base.add(stroke), base.sub(wing), base.add(wing), finish]
            vertices.forEach((p, i) => mesh.setVertexInterleaved(i, [p.x, p.y, p.z]))
            mesh.updateMesh()
        },
    }
}

export function ghostEdges(): vec3[][] {
    const edges: vec3[][] = []
    for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) {
        edges.push([new vec3(x, y, -0.5), new vec3(x, y, 0.5)])
        edges.push([new vec3(x, -0.5, y), new vec3(x, 0.5, y)])
        edges.push([new vec3(-0.5, x, y), new vec3(0.5, x, y)])
    }
    return edges
}
