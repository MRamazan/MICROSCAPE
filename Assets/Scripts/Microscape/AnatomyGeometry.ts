import type { AnatomicalInstance } from "./AnatomicalRegistry"

export function coordinates(v: vec3) { return { x: v.x, y: v.y, z: v.z } }
export function orientation(q: quat) { return { x: q.x, y: q.y, z: q.z, w: q.w } }

const measuredBounds = new WeakMap<AnatomicalInstance, { min: vec3, max: vec3, center: vec3, size: vec3 }>()

export function anatomyBounds(instance: AnatomicalInstance) {
    const cached = measuredBounds.get(instance)
    if (cached) return cached
    const meshes = instance.surfaces.map(surface => surface.visual.mesh)
    const min = new vec3(Math.min(...meshes.map(mesh => mesh.aabbMin.x)),
        Math.min(...meshes.map(mesh => mesh.aabbMin.y)), Math.min(...meshes.map(mesh => mesh.aabbMin.z)))
    const max = new vec3(Math.max(...meshes.map(mesh => mesh.aabbMax.x)),
        Math.max(...meshes.map(mesh => mesh.aabbMax.y)), Math.max(...meshes.map(mesh => mesh.aabbMax.z)))
    const bounds = { min, max, center: min.add(max).uniformScale(0.5), size: max.sub(min) }
    measuredBounds.set(instance, bounds)
    return bounds
}

export function projectAnatomy(camera: Camera, toViewer: mat4, instance: AnatomicalInstance) {
    const frame = instance.object.getTransform().getWorldTransform()
    const { min, max, center } = anatomyBounds(instance)
    const world = frame.multiplyPoint(center)
    const viewer = toViewer.multiplyPoint(world)
    let left = Infinity
    let right = -Infinity
    let top = Infinity
    let bottom = -Infinity
    let nearestDepth = Infinity
    for (const x of [min.x, max.x]) {
        for (const y of [min.y, max.y]) {
            for (const z of [min.z, max.z]) {
                const point = frame.multiplyPoint(new vec3(x, y, z))
                const depth = -toViewer.multiplyPoint(point).z
                if (depth > 0.1) {
                    nearestDepth = Math.min(nearestDepth, depth)
                    const visible = camera.worldSpaceToScreenSpace(point)
                    left = Math.min(left, visible.x)
                    right = Math.max(right, visible.x)
                    top = Math.min(top, visible.y)
                    bottom = Math.max(bottom, visible.y)
                }
            }
        }
    }
    const projected = viewer.z < -0.1 ? camera.worldSpaceToScreenSpace(world) : null
    const bounds = left !== Infinity ? { left, right, top, bottom } : null
    return {
        world, viewer, projected, bounds, nearestDepth,
        centerInFrame: !!projected && projected.x >= 0 && projected.x <= 1 && projected.y >= 0 && projected.y <= 1,
        intersectsFrame: !!bounds && bounds.left <= 1 && bounds.right >= 0 && bounds.top <= 1 && bounds.bottom >= 0,
    }
}
