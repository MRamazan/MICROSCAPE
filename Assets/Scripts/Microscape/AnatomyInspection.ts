import type { AnatomicalInstance } from "./AnatomicalRegistry"
import { overlapArea, projectPanel } from "./AdaptiveCardLayout"
import type { ViewRect } from "./AdaptiveCardLayout"

export const inspectionOperations = ["extract", "resize", "rotate_once", "rotate_continuously",
    "adjust_rotation", "stop_rotation", "guided_inspection"] as const
export type InspectionOperation = typeof inspectionOperations[number]
export const inspectionRotationSpeed = { minimum: 10, continuous: 30, fullTurn: 90 }
export interface InspectionRequest {
    operation: InspectionOperation
    magnification?: number
    scaleMode?: "absolute" | "relative"
    angle?: number
    speed?: number
    direction?: "clockwise" | "counterclockwise" | "reverse"
}

interface InspectionPlan {
    point: vec3
    magnification: number
}

export function planInspection(camera: Camera, occupied: readonly ViewRect[], origin: vec2 | null, radius: number,
    desired: number, reductions: readonly number[], current?: vec3): InspectionPlan | null {
    const viewer = camera.getSceneObject().getTransform()
    const inverse = viewer.getInvertedWorldTransform()
    const facing = viewer.getWorldRotation()
    const distance = (p: vec2) => Math.hypot(p.x - (origin?.x ?? 0.5), p.y - (origin?.y ?? 0.5))
        + (p.x > 0.32 && p.x < 0.68 ? 0.35 : 0)
    const centers = current ? [] : [0.13, 0.22, 0.29, 0.37, 0.45, 0.54, 0.62, 0.7, 0.78, 0.85].flatMap(y =>
        [0.1, 0.16, 0.22, 0.29, 0.36, 0.43, 0.5, 0.57, 0.64, 0.71, 0.78, 0.84, 0.9]
            .filter(x => !occupied.some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom))
            .map(x => new vec2(x, y))).sort((a, b) => distance(a) - distance(b))
    const points = current ? [current] : [88, 105, 118].flatMap(depth =>
        centers.map(point => camera.screenSpaceToWorldSpace(point, depth)))
    const fits = (point: vec3, magnification: number) => {
        const span = radius * magnification * 2 + 0.7
        const nearCenter = point.add(facing.multiplyVec3(new vec3(0, 0, span * 0.5 - 0.3)))
        const rect = projectPanel(camera, inverse, nearCenter, facing, new vec3(span, span, span))
        return !!rect && rect.left >= 0.04 && rect.right <= 0.96 && rect.top >= 0.05 && rect.bottom <= 0.95
            && occupied.every(other => overlapArea(rect, other) === 0)
    }
    for (const magnification of new Set([desired, ...reductions.map(value => Math.min(value, desired))])) {
        const point = points.find(candidate => fits(candidate, magnification))
        if (point) return { point, magnification }
    }
    return null
}

interface Motion {
    instance: AnatomicalInstance
    transform: Transform
    parent: Transform
    pivot: vec3
    center: vec3
    startCenter: vec3
    startScale: vec3
    targetScale: vec3
    rotation: quat
    elapsed: number
    lastTick: number
    duration: number
    degrees: number
    remaining: number
    speed: number
    direction: number
}

type InspectionStatus = "positioning" | "rotating" | "completed" | "stopped"
interface InspectionState {
    instanceId: string
    operation: InspectionOperation
    status: InspectionStatus
    magnification: number
    degrees: number
    speedDegreesPerSecond: number
    direction: "clockwise" | "counterclockwise"
}

export class AnatomyInspection {
    private motion: Motion | null = null
    private result: InspectionState | null = null

    get activeId(): string | null { return this.motion?.instance.definition.id ?? null }
    get subjectId(): string | null { return this.result?.instanceId ?? null }
    get positioning(): boolean { return this.result?.status === "positioning" }

    get state(): InspectionState | null {
        return this.result && { ...this.result, degrees: this.motion?.degrees ?? this.result.degrees }
    }

    start(instance: AnatomicalInstance, request: InspectionRequest, pivot: vec3, center: vec3,
        scale: vec3, magnification: number, now: number): void {
        this.stop()
        const transform = instance.object.getTransform()
        const parent = instance.object.getParent()!.getTransform()
        const localCenter = parent.getInvertedWorldTransform().multiplyPoint(center)
        const startScale = transform.getLocalScale()
        const rotation = transform.getLocalRotation()
        const startCenter = parent.getInvertedWorldTransform().multiplyPoint(transform.getWorldTransform().multiplyPoint(pivot))
        const remaining = request.operation === "rotate_continuously" ? Infinity
            : request.operation === "guided_inspection" || request.operation === "rotate_once" ? request.angle ?? 360 : 0
        const duration = startCenter.distance(localCenter) > 0.01 || startScale.distance(scale) > 0.00001 ? 0.45 : 0
        const direction = request.direction === "counterclockwise" ? -1 : 1
        const speed = request.speed ?? (request.operation === "rotate_continuously"
            ? inspectionRotationSpeed.continuous : inspectionRotationSpeed.fullTurn)
        this.result = { instanceId: instance.definition.id, operation: request.operation, magnification,
            status: duration ? "positioning" : remaining ? "rotating" : "completed",
            degrees: 0, speedDegreesPerSecond: speed, direction: direction > 0 ? "clockwise" : "counterclockwise" }
        if (duration || remaining) {
            this.motion = { instance, transform, parent, pivot, center: localCenter, startCenter, startScale, targetScale: scale,
                rotation, elapsed: 0, lastTick: now, duration, remaining, direction, speed, degrees: 0 }
        }
    }

    adjust(request: InspectionRequest): boolean {
        const motion = this.motion
        if (!motion || !this.result || !motion.remaining) return false
        if (request.speed !== undefined) motion.speed = request.speed
        if (request.direction) motion.direction = request.direction === "reverse" ? -motion.direction
            : request.direction === "clockwise" ? 1 : -1
        this.result = { ...this.result, speedDegreesPerSecond: motion.speed,
            direction: motion.direction > 0 ? "clockwise" : "counterclockwise" }
        return true
    }

    stop(id?: string): boolean {
        if (!this.motion || !this.result || (id && id !== this.activeId)) return false
        this.result = { ...this.result, status: "stopped", degrees: this.motion.degrees }
        this.motion = null
        return true
    }

    clear(): void {
        this.stop()
        this.result = null
    }

    update(now: number): void {
        const motion = this.motion
        if (!motion || !this.result) return
        // Cap catch-up after a stalled Preview frame to avoid a visible rotation jump.
        const dt = Math.max(0, Math.min(now - motion.lastTick, 0.1))
        motion.lastTick = now
        if (motion.elapsed < motion.duration) {
            motion.elapsed = Math.min(motion.duration, motion.elapsed + dt)
            const time = motion.elapsed / motion.duration
            const mix = time * time * (3 - 2 * time)
            this.apply(motion, vec3.lerp(motion.startCenter, motion.center, mix),
                vec3.lerp(motion.startScale, motion.targetScale, mix))
            if (time < 1) return
            this.result = { ...this.result, status: motion.remaining ? "rotating" : "completed" }
            if (!motion.remaining) this.motion = null
            return
        }
        const step = Math.min(motion.remaining, motion.speed * dt)
        motion.rotation = quat.angleAxis(-motion.direction * step * Math.PI / 180, vec3.up()).multiply(motion.rotation)
        motion.degrees += step
        motion.remaining = Math.max(0, motion.remaining - step)
        this.apply(motion, motion.center, motion.targetScale)
        if (!motion.remaining) {
            this.result = { ...this.result, status: "completed", degrees: motion.degrees }
            this.motion = null
        }
    }

    private apply(motion: Motion, center: vec3, scale: vec3): void {
        if (this.result?.status === "positioning") motion.transform.setLocalScale(scale)
        else motion.transform.setLocalRotation(motion.rotation)
        // Read the native matrix after the write so imported scale and rotation conventions
        // cannot displace the visible geometry pivot on specimens with offset meshes.
        const pivotWorld = motion.transform.getWorldTransform().multiplyPoint(motion.pivot)
        const pivotLocal = motion.parent.getInvertedWorldTransform().multiplyPoint(pivotWorld)
        motion.transform.setLocalPosition(motion.transform.getLocalPosition().add(center.sub(pivotLocal)))
    }
}
