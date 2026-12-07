import type { SpecimenWorkspace } from "./SpecimenWorkspace"

export const directions = ["left", "right", "above", "below", "top", "bottom", "center", "nearest", "farthest"]
type SceneContext = NonNullable<ReturnType<SpecimenWorkspace["getSceneContext"]>>
type Instance = SceneContext["instances"][number]

interface DirectionRequest {
    readonly direction?: string
    readonly relative?: Instance
    readonly worldSpace?: boolean
}

export function spokenDirection(text: string): { direction: string, relative: boolean } | null {
    // The transcript is only used to corroborate explicit English spatial phrases.
    const relative = /\b(left|right|above|below|underneath|under|nearer|farther)\s+(?:(?:of|than|to)\s+)?(?:it|that|this|the (?:selected|highlighted) (?:one|structure))\b|\bthe one (underneath|below)\b/i.exec(text)
    if (relative) {
        const value = (relative[1] ?? relative[2]).toLowerCase()
        return { direction: value === "nearer" ? "nearest" : value === "farther" ? "farthest"
            : value === "underneath" || value === "under" ? "below" : value, relative: true }
    }
    const absolute = /\b(leftmost|rightmost|uppermost|bottommost|nearest|closest|farthest|furthest)\b|\b(?:on|to|at|in)\s+(?:(?:the|my)\s+)?(?:far\s+)?(left|right|top|bottom|center|middle)\b/i.exec(text)
    if (!absolute) return null
    const name = (absolute[1] ?? absolute[2]).toLowerCase()
    const aliases: Record<string, string> = {
        leftmost: "left", rightmost: "right", uppermost: "top", bottommost: "bottom",
        closest: "nearest", furthest: "farthest", middle: "center",
    }
    return { direction: aliases[name] ?? name, relative: false }
}

export function rankAnatomy(candidates: readonly Instance[], request: DirectionRequest) {
    const { direction, relative, worldSpace } = request
    function axes(instance: Instance) {
        const viewer = instance.boundsCenterViewerCm
        const projected = instance.projectedCenter
        const position = instance.boundsCenterWorldCm
        return {
            x: worldSpace ? position.x : projected?.x ?? viewer.right / Math.max(1, viewer.forward),
            y: worldSpace ? position.y : projected ? -projected.y : viewer.up / Math.max(1, viewer.forward),
            distance: Math.hypot(viewer.right, viewer.up, viewer.forward),
        }
    }
    const anchor = relative ? axes(relative) : null
    const tolerance = worldSpace ? 0.2 : 0.004
    return candidates.flatMap(instance => {
        const { x, y, distance } = axes(instance)
        const center = instance.projectedCenter
        if (direction && !worldSpace && (!center || !instance.intersectsFrame)) return []
        if (relative && instance.id === relative.id) return []
        const dx = anchor ? x - anchor.x : x
        const dy = anchor ? y - anchor.y : y
        const dd = anchor ? distance - anchor.distance : distance
        let score: number
        switch (direction) {
            case "left": if (anchor && dx >= -tolerance) return []; score = anchor ? Math.abs(dx) : x; break
            case "right": if (anchor && dx <= tolerance) return []; score = anchor ? Math.abs(dx) : -x; break
            case "top":
            case "above": if (anchor && dy <= tolerance) return []; score = anchor ? Math.abs(dy) : -y; break
            case "bottom":
            case "below": if (anchor && dy >= -tolerance) return []; score = anchor ? Math.abs(dy) : y; break
            case "nearest": if (anchor && dd >= -0.35) return []; score = anchor ? Math.abs(dd) : distance; break
            case "farthest": if (anchor && dd <= 0.35) return []; score = anchor ? Math.abs(dd) : -distance; break
            default: score = anchor ? Math.hypot(dx, dy) : center ? Math.hypot(center.x - 0.5, center.y - 0.5) : Infinity
        }
        return [{ instance, score }]
    }).sort((a, b) => a.score - b.score || a.instance.id.localeCompare(b.instance.id))
}
