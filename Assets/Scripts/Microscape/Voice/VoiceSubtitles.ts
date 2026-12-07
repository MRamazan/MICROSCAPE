import { createChildSceneObjectWithParentLayer as child } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import { applyInstrumentFont, holoControlPlate, palette } from "../Holographic"
import type { TranscriptMessage } from "./VoiceTranscript"

export const subtitleSafeTop = 0.875
const subtitleBottom = 0.981
const subtitleDepth = 85
const fontSize = 82
const fontHeight = fontSize / 43.886
const lingerSeconds = 5.5
const speakerColumn = 7.0
const horizontalPadding = 1.35

function captionPages(message: TranscriptMessage, width: number): string[] {
    const text = message.text.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim()
    if (!text) return []
    const measure = (value: string): number => Array.from(value).reduce((total, character) =>
        total + (/[MW@%]/.test(character) ? 0.85 : /[ilI.,:!' ]/.test(character) ? 0.29 : 0.55), 0)
    const budget = Math.max(10, width / fontHeight - 1)
    const lines: string[] = []
    let line = ""
    let lineWidth = 0
    for (const word of text.split(" ")) {
        const wordWidth = measure(word)
        const available = budget
        if (line && lineWidth + wordWidth + 0.32 > available) {
            lines.push(line)
            line = ""
            lineWidth = 0
        }
        if (line) lineWidth += 0.32
        line += (line ? " " : "") + word
        lineWidth += wordWidth
    }
    lines.push(line)
    if (message.incomplete) lines[lines.length - 1] += " …"
    const pages: string[] = []
    for (let index = 0; index < lines.length; index += 2) pages.push(lines.slice(index, index + 2).join("\n"))
    return pages
}

export class VoiceSubtitles {
    private readonly host: SceneObject
    private readonly label: Text
    private readonly speaker: Text
    private readonly frame: SceneObject
    private readonly plate: ReturnType<typeof holoControlPlate> | null
    private active: TranscriptMessage | null = null
    private expires = 0
    private speaking = false
    private pages: string[] = []
    private page = 0
    private pageStartedAt = 0
    private width = 0
    private height = 0

    constructor(parent: SceneObject, private readonly camera: Camera, material?: Material) {
        this.host = child("Voice Subtitles", parent)
        this.frame = child("Subtitle Instrument Glass", this.host)
        this.plate = material ? holoControlPlate(this.frame, material, 60, 6, palette.violet,
            new vec4(0.025, 0.08, 0.135, 0.78), 48) : null
        this.speaker = child("Subtitle Speaker", this.host).createComponent("Component.Text") as Text
        applyInstrumentFont(this.speaker, "number")
        this.speaker.size = 40
        this.speaker.horizontalAlignment = HorizontalAlignment.Left
        this.speaker.verticalAlignment = VerticalAlignment.Center
        this.speaker.horizontalOverflow = HorizontalOverflow.Truncate
        this.speaker.renderOrder = 50
        this.label = this.host.createComponent("Component.Text") as Text
        applyInstrumentFont(this.label, "body")
        this.label.size = fontSize
        this.label.textFill.color = palette.ice
        this.label.horizontalAlignment = HorizontalAlignment.Left
        this.label.verticalAlignment = VerticalAlignment.Bottom
        this.label.horizontalOverflow = HorizontalOverflow.Truncate
        this.label.verticalOverflow = VerticalOverflow.Overflow
        this.label.outlineSettings.enabled = true
        this.label.outlineSettings.size = 0.10
        this.label.outlineSettings.fill.color = new vec4(0.018, 0.026, 0.041, 0.95)
        this.label.backgroundSettings.enabled = !this.plate
        this.label.backgroundSettings.fill.color = new vec4(0.018, 0.028, 0.047, 0.88)
        this.label.backgroundSettings.margins = Rect.create(0.65, 0.65, 0.24, 0.24)
        this.label.backgroundSettings.cornerRadius = 0.25
        this.label.renderOrder = 50
        this.host.enabled = false
    }

    get visible(): boolean { return this.host.enabled }
    get text(): string { return this.label.text ? this.speaker.text + ": " + this.label.text : "" }

    setSpeaking(speaking: boolean, now: number): void {
        if (this.speaking && !speaking && this.active?.role === "assistant") this.expires = now + lingerSeconds
        this.speaking = speaking
    }

    receive(message: TranscriptMessage, now: number): void {
        const current = this.active
        if (!message.text.trim() || (current && (message.session < current.session
            || (message.session === current.session && (message.turn < current.turn
                || (message.turn === current.turn && current.role === "assistant" && message.role === "learner")))))) return
        if (!current || current.session !== message.session || current.turn !== message.turn || current.role !== message.role
            || !this.host.enabled) {
            this.page = 0
            this.pageStartedAt = now
        }
        const changed = current?.text !== message.text || current?.incomplete !== message.incomplete
        this.active = message
        this.expires = Math.max(now, !message.incomplete ? message.audio?.queuedUntil ?? now : now) + lingerSeconds
        const speaker = message.role === "learner" ? "You" : "Assistant"
        if (this.speaker.text !== speaker) {
            this.speaker.text = speaker
            const accent = message.role === "learner" ? palette.cyan : palette.violet
            this.speaker.textFill.color = accent
            this.plate?.setAccent(accent)
        }
        if (changed) this.reflow()
        this.update(now)
    }

    update(now: number): void {
        if (!this.active) {
            this.host.enabled = false
            return
        }
        const words = this.pages[this.page]?.split(/\s+/).length ?? 0
        const readingSeconds = Math.max(1.45, Math.min(4.5, words * 0.29))
        const audio = this.active.audio
        if (audio && !this.active.incomplete) {
            const elapsed = Math.max(0, audio.duration - Math.max(0, audio.queuedUntil - now))
            const wordsPerPage = this.pages.map(page => page.split(/\s+/).length)
            const totalWords = wordsPerPage.reduce((sum, count) => sum + count, 0)
            const secondsPerWord = audio.complete && totalWords ? audio.duration / totalWords : 0.33
            let boundary = wordsPerPage.slice(0, this.page + 1).reduce((sum, count) => sum + count, 0)
            while (this.page + 1 < this.pages.length && elapsed >= boundary * secondsPerWord) {
                this.page++
                boundary += wordsPerPage[this.page]
            }
        } else if (!audio && this.page + 1 < this.pages.length && now - this.pageStartedAt >= readingSeconds) {
            this.page++
            this.pageStartedAt = now
        }
        if ((!!audio || this.page + 1 >= this.pages.length) && now >= this.expires && now - this.pageStartedAt >= readingSeconds
            && !(this.speaking && this.active.role === "assistant")) {
            this.host.enabled = false
            return
        }
        const viewer = this.camera.getSceneObject().getTransform()
        const low = this.camera.screenSpaceToWorldSpace(new vec2(0.08, subtitleBottom), subtitleDepth)
        const high = this.camera.screenSpaceToWorldSpace(new vec2(0.92, subtitleSafeTop), subtitleDepth)
        const rotation = viewer.getWorldRotation()
        const span = rotation.invert().multiplyVec3(high.sub(low))
        const width = Math.min(80, Math.abs(span.x))
        const height = Math.abs(span.y)
        const transform = this.host.getTransform()
        transform.setWorldPosition(low.add(high).uniformScale(0.5))
        transform.setWorldRotation(rotation)
        if (Math.abs(transform.getWorldScale().x - 1) > 0.001) transform.setWorldScale(vec3.one())
        if (Math.abs(width - this.width) > 0.025 || Math.abs(height - this.height) > 0.025) {
            this.width = width
            this.height = height
            this.frame.getTransform().setLocalScale(new vec3(width / 60, height / 6, 1))
            const left = -width / 2 + horizontalPadding
            this.speaker.layoutRect = Rect.create(left, left + speakerColumn - 0.75, -height / 2, height / 2)
            this.label.layoutRect = Rect.create(left + speakerColumn, width / 2 - horizontalPadding, -height / 2 + 0.36, height / 2 - 0.35)
            this.reflow()
        }
        const caption = this.pages[this.page] ?? ""
        if (this.label.text !== caption) this.label.text = caption
        this.host.enabled = !!this.label.text
    }

    clear(): void {
        this.active = null
        this.pages = []
        this.page = 0
        this.speaking = false
        this.host.enabled = false
        if (this.label.text) this.label.text = ""
    }

    private reflow(): void {
        this.pages = this.active ? captionPages(this.active, Math.max(10, this.width - speakerColumn - horizontalPadding * 2)) : []
        this.page = Math.min(this.page, Math.max(0, this.pages.length - 1))
    }
}
