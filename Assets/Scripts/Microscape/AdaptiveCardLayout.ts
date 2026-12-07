export interface ViewRect {
    left: number
    right: number
    top: number
    bottom: number
}

export interface LayoutObstacle {
    rect: ViewRect
    kind: "specimen" | "target" | "anatomy" | "controls"
}

export interface CardPlacement {
    point: vec3
    rect: ViewRect
    clipping: number
    anatomy: number
    controls: number
    score: number
}

const safeView: ViewRect = { left: 0.038, right: 0.962, top: 0.042, bottom: 0.945 }
const gap = 0.025
const area = (rect: ViewRect) => Math.max(0, rect.right - rect.left) * Math.max(0, rect.bottom - rect.top)
const middle = (rect: ViewRect) => new vec2((rect.left + rect.right) * 0.5, (rect.top + rect.bottom) * 0.5)
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function overlapArea(a: ViewRect, b: ViewRect): number {
    return area({ left: Math.max(a.left, b.left), right: Math.min(a.right, b.right),
        top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) })
}

export function padViewRect(rect: ViewRect, padding: number): ViewRect {
    return { left: rect.left - padding, right: rect.right + padding,
        top: rect.top - padding, bottom: rect.bottom + padding }
}

export function fitPanelOffset(panel: ViewRect, specimen: ViewRect | null, obstacles: readonly ViewRect[], gap = 0.022): vec2 {
    const minX = safeView.left - panel.left
    const maxX = safeView.right - panel.right
    const minY = safeView.top - panel.top
    const maxY = safeView.bottom - panel.bottom
    const fit = (value: number, min: number, max: number) => min <= max ? clamp(value, min, max) : (min + max) / 2
    const baseX = fit(0, minX, maxX)
    const baseY = fit(0, minY, maxY)
    if (!specimen && !obstacles.length) return new vec2(baseX, baseY)
    const reference = specimen ?? obstacles[0]

    const right = reference.right + gap - panel.left
    const above = reference.top - gap - panel.bottom
    const below = reference.bottom + gap - panel.top
    const left = reference.left - gap - panel.right
    const across = (reference.left + reference.right - panel.left - panel.right) * 0.5
    const candidates = [
        new vec2(baseX, baseY),
        new vec2(Math.max(baseX, right), baseY),
        new vec2(baseX, Math.min(baseY, above)),
        new vec2(across, Math.min(baseY, above)),
        new vec2(maxX, Math.min(baseY, above)),
        new vec2(baseX, Math.max(baseY, below)),
        new vec2(Math.min(baseX, left), baseY),
    ]
    for (const obstacle of obstacles) {
        const under = obstacle.bottom + gap - panel.top
        const over = obstacle.top - gap - panel.bottom
        candidates.push(new vec2(Math.max(baseX, right), under), new vec2(Math.min(baseX, left), under),
            new vec2(baseX, under), new vec2(baseX, over), new vec2(across, Math.min(above, over)),
            new vec2(obstacle.left - gap - panel.right, baseY),
            new vec2(obstacle.right + gap - panel.left, baseY))
    }
    const keepout = obstacles.map(rect => padViewRect(rect, gap))
    const specimenKeepout = specimen && padViewRect(specimen, gap)
    const footprint = area(panel)
    let best = new vec2(baseX, baseY)
    let score = Infinity
    for (const candidate of candidates) {
        const x = fit(candidate.x, minX, maxX)
        const y = fit(candidate.y, minY, maxY)
        const moved = { left: panel.left + x, right: panel.right + x, top: panel.top + y, bottom: panel.bottom + y }
        const covered = (specimenKeepout ? overlapArea(moved, specimenKeepout) : 0)
            + keepout.reduce((total, rect) => total + overlapArea(moved, rect), 0)
        const cost = covered / Math.max(0.0001, footprint) * 20 + Math.hypot(x, y * 1.35)
        if (cost < score) {
            best = new vec2(x, y)
            score = cost
        }
    }
    return best
}

export function projectPanel(camera: Camera, toViewer: mat4, position: vec3, orientation: quat,
    size: vec3): ViewRect | null {
    let left = Infinity
    let right = -Infinity
    let top = Infinity
    let bottom = -Infinity
    for (const x of [-size.x / 2, size.x / 2]) {
        for (const y of [-size.y / 2, size.y / 2]) {
            for (const z of [-size.z, 0.3]) {
                const world = position.add(orientation.multiplyVec3(new vec3(x, y, z)))
                if (toViewer.multiplyPoint(world).z > -0.5) return null
                const projected = camera.worldSpaceToScreenSpace(world)
                left = Math.min(left, projected.x)
                right = Math.max(right, projected.x)
                top = Math.min(top, projected.y)
                bottom = Math.max(bottom, projected.y)
            }
        }
    }
    return { left, right, top, bottom }
}

export function chooseCardPlacement(camera: Camera, toViewer: mat4, orientationAt: (point: vec3) => quat, size: vec3,
    target: ViewRect, reference: ViewRect, depth: number, obstacles: readonly LayoutObstacle[],
    previous: vec3 | null, preferNew: boolean, maxCenterY = Infinity, reserved: readonly ViewRect[] = []): CardPlacement | null {
    const focus = middle(target)
    const visibleFocus = new vec2(clamp(focus.x, safeView.left, safeView.right), clamp(focus.y, safeView.top, safeView.bottom))
    const referenceCenter = middle(reference)
    const usableDepth = clamp(depth, 56, 112)
    const fromScreen = (point: vec2) => camera.screenSpaceToWorldSpace(point, usableDepth)

    const evaluate = (point: vec3): CardPlacement | null => {
        if (camera.worldSpaceToScreenSpace(point).y > maxCenterY) return null
        const rect = projectPanel(camera, toViewer, point, orientationAt(point), size)
        if (!rect || reserved.some(other => overlapArea(rect, other) > 0.00005)) return null
        const footprint = Math.max(0.0001, area(rect))
        const clipping = Math.max(0, 1 - overlapArea(rect, safeView) / footprint)
        let anatomy = 0
        let controls = 0
        let selection = 0
        for (const obstacle of obstacles) {
            const fraction = overlapArea(rect, obstacle.rect) / footprint
            if (obstacle.kind === "controls") controls += fraction
            else if (obstacle.kind === "target") selection += fraction
            else anatomy += fraction
        }
        const center = middle(rect)
        const connection = Math.hypot(center.x - visibleFocus.x, center.y - visibleFocus.y)
        const displacement = previous ? previous.distance(point) : 0
        const score = (clipping > 0.006 ? 1600 : 0) + (anatomy + selection > 0.006 ? 300 : 0)
            + (controls > 0.006 ? 420 : 0) + clipping * 1600 + anatomy * 450 + selection * 550 + controls * 900
            + connection * 3 + Math.min(50, displacement) * 0.010
        return { point, rect, clipping, anatomy: anatomy + selection, controls, score }
    }
    const current = previous ? evaluate(previous) : null
    if (!preferNew && current && current.clipping < 0.008 && current.anatomy < 0.006 && current.controls < 0.004) return current

    const focusPoint = fromScreen(visibleFocus)
    const example = projectPanel(camera, toViewer, focusPoint, orientationAt(focusPoint), size)
    if (!example) return current
    const left = reference.left - (example.right - visibleFocus.x) - gap
    const right = reference.right + (visibleFocus.x - example.left) + gap
    const up = reference.top - (example.bottom - visibleFocus.y) - gap
    const down = reference.bottom + (visibleFocus.y - example.top) + gap
    const candidates = [
        [visibleFocus.x, up], [left, visibleFocus.y], [right, visibleFocus.y], [visibleFocus.x, down],
        [referenceCenter.x, up], [referenceCenter.x, down],
        [left, up], [right, up], [left, down], [right, down],
        [safeView.left, visibleFocus.y], [safeView.right, visibleFocus.y],
        [visibleFocus.x, safeView.top], [visibleFocus.x, safeView.bottom],
        [safeView.left, safeView.top], [safeView.right, safeView.top],
        [safeView.left, safeView.bottom], [safeView.right, safeView.bottom],
        [0.5, safeView.top], [0.5, up],
        [0.5, 0.5],
    ]
    let best: CardPlacement | null = null
    const consider = (x: number, y: number, previousBest: CardPlacement | null): CardPlacement | null => {
        const position = new vec2(clamp(x, safeView.left, safeView.right),
            Math.min(clamp(y, safeView.top, safeView.bottom), maxCenterY))
        let point = fromScreen(position)
        // Reproject after the first correction because depth and oblique perspective can shift the full box.
        for (let pass = 0; pass < 2; pass++) {
            const rect = projectPanel(camera, toViewer, point, orientationAt(point), size)
            if (!rect) break
            const dx = clamp(0, safeView.left - rect.left, safeView.right - rect.right)
            const dy = clamp(0, safeView.top - rect.top, safeView.bottom - rect.bottom)
            if (Math.abs(dx) + Math.abs(dy) < 0.0006) break
            position.x += dx
            position.y += dy
            point = fromScreen(position)
        }
        const entry = evaluate(point)
        return entry && (!previousBest || entry.score < previousBest.score) ? entry : previousBest
    }
    for (const [x, y] of candidates) best = consider(x, y, best)
    // The usual slots are enough in open layouts. In a crowded view, try the edges of protected controls.
    const needsClearance = (placement: CardPlacement | null) => !placement
        || placement.controls > 0.004 || placement.anatomy > 0.006 || placement.clipping > 0.006
    if (needsClearance(best)) {
        for (const obstacle of obstacles) {
            if (obstacle.kind !== "controls") continue
            const rect = obstacle.rect
            const before = rect.left - (example.right - visibleFocus.x) - gap
            const after = rect.right + (visibleFocus.x - example.left) + gap
            const over = rect.top - (example.bottom - visibleFocus.y) - gap
            const under = rect.bottom + (visibleFocus.y - example.top) + gap
            for (const y of [visibleFocus.y, up, down]) {
                best = consider(before, y, best)
                best = consider(after, y, best)
            }
            best = consider(referenceCenter.x, over, best)
            best = consider(referenceCenter.x, under, best)
            if (!needsClearance(best)) break
        }
    }
    if (!best) return current
    if (current && !preferNew && best.score + 1.15 >= current.score) return current
    return best
}
