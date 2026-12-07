import type { AnatomicalInstance } from "./AnatomicalRegistry"
import { projectAnatomy } from "./AnatomyGeometry"
import { palette } from "./Holographic"
import { makeLines } from "./SpatialVisuals"

export type HighlightMode = "preview" | "manual" | "proposal" | "confirmed"
type CueMode = HighlightMode | "hover" | "grab"

type CueStyle = {
    name: string
    color: vec4
    length: number
    detail: "none" | "paired" | "dashed"
}

const renderOrder = 3
const fadeSeconds = 0.14
const selectionStroke = 0.0045

function bracketSegments(style: CueStyle): vec3[][] {
    const segments: vec3[][] = []
    const bevel = Math.min(0.055, style.length * 0.6)
    for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
            const at = (x: number, y: number) => new vec3(sx * (0.5 - x), sy * (0.5 - y), 0)
            segments.push([at(0, style.length), at(0, bevel), at(bevel, 0), at(style.length, 0)])
            if (style.detail === "paired") {
                segments.push([at(0.034, 0.16), at(0.034, 0.078), at(0.078, 0.034), at(0.16, 0.034)])
            } else if (style.detail === "dashed") {
                segments.push([at(0.18, 0), at(0.25, 0)], [at(0, 0.18), at(0, 0.25)])
            }
        }
    }
    return segments
}

// The markers frame the projected geometry, leaving all imported materials untouched.
export class AnatomyHighlight {
    private readonly views: Record<CueMode, ReturnType<typeof makeLines>>
    private readonly colors: Record<CueMode, vec4>
    private readonly activeIds = new Map<string, string>()
    private readonly appearedAt = new Map<string, number>()
    private readonly opacity = new Map<string, number>()
    private readonly groupViews: ReturnType<typeof makeLines>[] = []

    constructor(private readonly parent: SceneObject, private readonly material: Material, private readonly camera: Camera) {
        const styles: Record<CueMode, CueStyle> = {
            hover: { name: "Aim Brackets", color: new vec4(palette.ice.x, palette.ice.y, palette.ice.z, 0.50), length: 0.08, detail: "none" },
            preview: { name: "Focus Brackets", color: palette.cyan, length: 0.20, detail: "none" },
            manual: { name: "Selection Brackets", color: new vec4(0.50, 1, 1, 1), length: 0.31, detail: "paired" },
            proposal: { name: "Candidate Brackets", color: palette.violet, length: 0.13, detail: "dashed" },
            confirmed: { name: "Confirmed Brackets", color: palette.teal, length: 0.21, detail: "paired" },
            grab: { name: "Manipulation Brackets", color: palette.amber, length: 0.23, detail: "paired" },
        }
        this.colors = Object.fromEntries(Object.entries(styles).map(([mode, style]) => [mode, style.color])) as Record<CueMode, vec4>
        this.views = Object.fromEntries(Object.entries(styles).map(([mode, style]) => {
            const width = mode === "manual" ? 4 : mode === "hover" || mode === "proposal" ? 1 : 2
            const view = this.makeCue(style, width)
            return [mode, view]
        })) as Record<CueMode, ReturnType<typeof makeLines>>
    }

    private makeCue(style: CueStyle, width: number): ReturnType<typeof makeLines> {
        const view = makeLines(this.parent, style.name, this.material, style.color, bracketSegments(style),
            width === 4 ? selectionStroke : 0)
        const renderer = view.host.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
        renderer.renderOrder = renderOrder
        const pass = view.material.mainPass
        pass.depthTest = false
        pass.depthWrite = false
        pass.blendMode = BlendMode.Normal
        pass.lineWidth = width
        view.host.enabled = false
        return view
    }

    hasFocus(id: string): boolean {
        return (["preview", "manual", "proposal", "confirmed"] as const).some(mode => this.activeIds.get(mode) === id)
    }

    update(focus: AnatomicalInstance | null, mode: HighlightMode | null, hover: AnatomicalInstance | null,
        grabbed: AnatomicalInstance | null, group: readonly AnatomicalInstance[] = []): void {
        if (!focus && !hover && !grabbed && this.activeIds.size === 0) return
        const head = this.camera.getSceneObject().getTransform()
        const inverse = head.getInvertedWorldTransform()
        const facing = head.getWorldRotation()
        const now = getTime()
        for (const state of Object.keys(this.views) as CueMode[]) {
            const instance = state === "grab" ? grabbed : state === "hover" ? (hover !== focus ? hover : null)
                : mode === state && focus !== grabbed ? focus : null
            this.place(state, instance, inverse, facing, now)
        }
        while (this.groupViews.length < group.length - 1) {
            this.groupViews.push(this.makeCue({ name: "Walkthrough group bracket", color: palette.cyan, length: 0.20, detail: "none" }, 2))
        }
        for (let i = 0; i < this.groupViews.length; i++) {
            this.place("preview", group[i + 1] ?? null, inverse, facing, now, "tour-group-" + i, this.groupViews[i])
        }
    }

    private place(mode: CueMode, instance: AnatomicalInstance | null, inverse: mat4, facing: quat, now: number,
        key: string = mode, view = this.views[mode]): void {
        if (!instance) {
            if (this.activeIds.delete(key)) view.host.enabled = false
            return
        }
        const id = instance.definition.id
        if (this.activeIds.get(key) !== id) {
            this.activeIds.set(key, id)
            this.appearedAt.set(key, now)
        }
        const geometry = projectAnatomy(this.camera, inverse, instance)
        const bounds = geometry.bounds
        if (!geometry.centerInFrame || !bounds) {
            view.host.enabled = false
            return
        }
        const centerX = (bounds.left + bounds.right) * 0.5
        const centerY = (bounds.top + bounds.bottom) * 0.5
        const inset = mode === "hover" ? 0.008 : mode === "manual" ? 0.019 : 0.014
        const halfWidth = Math.max(0.017, (bounds.right - bounds.left) * 0.5 + inset)
        const halfHeight = Math.max(0.015, (bounds.bottom - bounds.top) * 0.5 + inset)
        const viewport = (value: number) => Math.min(0.925, Math.max(0.075, value))
        const left = viewport(centerX - halfWidth)
        const right = viewport(centerX + halfWidth)
        const top = viewport(centerY - halfHeight)
        const bottom = viewport(centerY + halfHeight)
        if (right - left < 0.012 || bottom - top < 0.012) {
            view.host.enabled = false
            return
        }
        const depth = Math.max(10, -geometry.viewer.z - 0.6)
        const low = this.camera.screenSpaceToWorldSpace(new vec2(left, bottom), depth)
        const high = this.camera.screenSpaceToWorldSpace(new vec2(right, top), depth)
        const span = facing.invert().multiplyVec3(high.sub(low))
        const transform = view.host.getTransform()
        transform.setWorldPosition(low.add(high).uniformScale(0.5))
        transform.setWorldRotation(facing)
        if (view.resizeRibbon) {
            // Use the full view height as the unit so resizing the organelle only moves the corners.
            const viewHeight = Math.abs(span.y) / (bottom - top)
            view.resizeRibbon(Math.abs(span.x) / viewHeight, bottom - top)
            transform.setWorldScale(vec3.one().uniformScale(viewHeight))
        } else {
            transform.setWorldScale(new vec3(Math.abs(span.x), Math.abs(span.y), 1))
        }
        const fade = Math.min(1, (now - (this.appearedAt.get(key) ?? now)) / fadeSeconds)
        const pulse = mode === "proposal" ? 0.84 + 0.12 * Math.sin(now * 4) : 1
        const color = this.colors[mode]
        const initialOpacity = mode === "manual" ? 0.82 : 0.45
        const opacity = color.w * (initialOpacity + (1 - initialOpacity) * fade) * pulse
        if (Math.abs(opacity - (this.opacity.get(key) ?? -1)) > 0.01) {
            view.material.mainPass.baseColor = new vec4(color.x, color.y, color.z, opacity)
            this.opacity.set(key, opacity)
        }
        view.host.enabled = true
    }
}
