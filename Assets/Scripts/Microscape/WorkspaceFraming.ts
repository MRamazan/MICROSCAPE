export const framingMotion = {
    yawDeadZone: 13 * Math.PI / 180,
    pitchDeadZone: 10 * Math.PI / 180,
    positionDeadZoneCm: 12,
    speedCmPerSecond: 66,
    verticalSpeedCmPerSecond: 29,
    yawRadiansPerSecond: 75 * Math.PI / 180,
    dampingSeconds: 0.30,
    sampleSeconds: 0.10,
}

type ViewPose = { position: vec3, yaw: number, pitch: number }
type FrameGoal = { position: vec3, yaw: number }

const radians = Math.PI / 180
const clamp = (value: number, bound: number) => Math.max(-bound, Math.min(bound, value))
const yawDifference = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
const viewForward = new vec3(0, 0, -1)

export class WorkspaceFraming {
    locked = false
    private pending = false
    private lastSampleAt = -1
    private reference: ViewPose | null = null
    private goal: FrameGoal | null = null

    constructor(private readonly root: Transform, private readonly camera: Camera,
        private readonly measureFrame: () => { center: vec3, distanceCm: number }) {}

    get moving(): boolean { return this.pending || this.goal !== null }

    setLocked(value: boolean): void {
        if (this.locked === value) return
        this.locked = value
        this.pending = value
        this.goal = null
        this.reference = null
    }

    recenter(): void {
        this.pending = true
        this.lastSampleAt = -1
    }

    update(now: number, elapsed: number, suspended: boolean): void {
        if (suspended || (!this.locked && !this.moving)) return
        if (this.pending || now - this.lastSampleAt >= framingMotion.sampleSeconds) {
            this.lastSampleAt = now
            const head = this.readView()
            const reference = this.reference
            if (this.pending || (this.locked && (!reference ||
                Math.abs(yawDifference(reference.yaw, head.yaw)) >= framingMotion.yawDeadZone ||
                Math.abs(head.pitch - reference.pitch) >= framingMotion.pitchDeadZone ||
                head.position.distance(reference.position) >= framingMotion.positionDeadZoneCm))) {
                this.reference = head
                this.goal = this.makeGoal(head)
                this.pending = false
            }
        }
        const goal = this.goal
        if (!goal) return
        const dt = Math.max(0, Math.min(0.05, elapsed))
        if (dt === 0) return
        const blend = 1 - Math.exp(-dt / framingMotion.dampingSeconds)
        const from = this.root.getWorldPosition()
        const error = goal.position.sub(from)
        const forward = this.root.getWorldRotation().multiplyVec3(viewForward)
        const yaw = Math.atan2(-forward.x, -forward.z)
        const turn = yawDifference(yaw, goal.yaw)
        if (error.length < 0.18 && Math.abs(turn) < 0.24 * radians) {
            this.root.setWorldPosition(goal.position)
            this.root.setWorldRotation(quat.fromEulerAngles(0, goal.yaw, 0))
            this.goal = null
            return
        }
        const horizontal = new vec3(error.x, 0, error.z)
        const distance = horizontal.length
        const step = distance > 0.0001
            ? horizontal.uniformScale(Math.min(blend, framingMotion.speedCmPerSecond * dt / distance))
            : vec3.zero()
        this.root.setWorldPosition(from.add(new vec3(step.x, clamp(error.y * blend,
            framingMotion.verticalSpeedCmPerSecond * dt), step.z)))
        this.root.setWorldRotation(quat.fromEulerAngles(0,
            yaw + clamp(turn * blend, framingMotion.yawRadiansPerSecond * dt), 0))
    }

    private readView(): ViewPose {
        const head = this.camera.getSceneObject().getTransform()
        const forward = head.getWorldRotation().multiplyVec3(viewForward)
        const horizontal = Math.hypot(forward.x, forward.z)
        const rootForward = this.root.getWorldRotation().multiplyVec3(viewForward)
        const yaw = horizontal > 0.20 ? Math.atan2(-forward.x, -forward.z)
            : this.reference?.yaw ?? Math.atan2(-rootForward.x, -rootForward.z)
        return { position: head.getWorldPosition(), yaw, pitch: Math.atan2(forward.y, horizontal) }
    }

    private makeGoal(head: ViewPose): FrameGoal {
        const { center, distanceCm } = this.measureFrame()
        const heading = quat.fromEulerAngles(0, head.yaw, 0)
        const raise = clamp(Math.sin(head.pitch) * distanceCm, 43)
        const placement = new vec3(-center.x, -3 + raise - center.y, -distanceCm - center.z)
        return { position: head.position.add(heading.multiplyVec3(placement)), yaw: head.yaw }
    }
}
