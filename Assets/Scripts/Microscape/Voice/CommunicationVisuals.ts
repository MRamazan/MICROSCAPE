import type { ElementContent } from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import { RoundedRectangle, RoundedRectBlendMode } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import { applyInstrumentFont, holoSurface, palette } from "../Holographic"
import type { InstrumentTextRole } from "../Holographic"
import { makeLines } from "../SpatialVisuals"
import type { VoiceState } from "./VoiceSession"

export const linkStates: Record<VoiceState, { label: string, color: vec4 }> = {
    idle: { label: "Idle", color: palette.muted },
    connecting: { label: "Connecting", color: palette.cyan },
    listening: { label: "Listening", color: palette.teal },
    processing: { label: "Processing", color: palette.cyan },
    speaking: { label: "Speaking", color: palette.violet },
    unavailable: { label: "Unavailable", color: palette.amber },
}

export function instrumentTypography(content: ElementContent, role: InstrumentTextRole = "control", top = false): () => void {
    let applied: Text | null = null
    const apply = (): void => {
        const nativeText = content.textComponent
        if (!nativeText || (applied && !isNull(applied) && nativeText.isSame(applied))) return
        applied = nativeText
        applyInstrumentFont(nativeText, role)
        if (top) nativeText.verticalAlignment = VerticalAlignment.Top
    }
    content.onInitialized.add(apply)
    apply()
    return apply
}

export function communicationSurface(host: SceneObject, name: string, material: Material | undefined,
    width: number, height: number, accent: vec4, depth: number) {
    if (material) return holoSurface(host, name, material, width, height, { accent, depth })
    const plate = host.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    plate.size = new vec2(width, height)
    plate.cornerRadius = 0.43
    plate.blendMode = RoundedRectBlendMode.Normal
    plate.backgroundColor = new vec4(0.08, 0.14, 0.24, 0.85)
    plate.border = true
    plate.borderSize = 0.055
    plate.borderColor = accent
    plate.initialize()
    return { host, setOpacity: (opacity: number) => { plate.opacity = opacity } }
}

export function communicationMeter(parent: SceneObject, material?: Material) {
    if (!material) return null
    const heights = [0.40, 0.82, 1.15, 1.48, 1.07, 0.72, 0.36]
    const meter = makeLines(parent, "Link signal mark", material, palette.cyan,
        heights.map((height, index) => {
            const x = (index - 3) * 0.25
            return [new vec3(x, -height / 2, 0), new vec3(x, height / 2, 0)]
        }))
    const ink = meter.material.mainPass
    ink.blendMode = BlendMode.Normal
    ink.depthWrite = false
    ink.lineWidth = 2.4
    const transform = meter.host.getTransform()
    return {
        update(state: VoiceState, now: number): void {
            const moving = state !== "idle" && state !== "unavailable"
            const accent = state === "idle" ? palette.cyan : linkStates[state].color
            const pulse = moving ? 0.86 + Math.sin(now * (state === "speaking" ? 9 : 3.8)) * 0.14 : 0.88
            transform.setLocalScale(new vec3(1, pulse, 1))
            ink.baseColor = new vec4(accent.x, accent.y, accent.z, moving ? 0.92 : 0.80)
        },
    }
}
