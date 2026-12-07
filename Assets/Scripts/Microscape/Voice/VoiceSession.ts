export type VoiceState = "idle" | "connecting" | "listening" | "processing" | "speaking" | "unavailable"

type ActiveState = Exclude<VoiceState, "idle" | "unavailable">

const transitions: Readonly<Record<ActiveState, readonly ActiveState[]>> = {
    connecting: ["listening"],
    listening: ["processing", "speaking"],
    processing: ["listening", "speaking"],
    speaking: ["listening"],
}

export class VoiceSession {
    private generation = 0
    private phase: VoiceState = "idle"
    private activeId: number | null = null

    get state(): VoiceState { return this.phase }
    get id(): number | null { return this.activeId }

    begin(): number | null {
        if (this.activeId !== null) return null
        this.activeId = ++this.generation
        this.phase = "connecting"
        return this.activeId
    }

    isCurrent(id: number): boolean {
        return this.activeId === id
    }

    move(id: number, next: ActiveState): boolean {
        if (!this.isCurrent(id)) return false
        const previous = this.phase as ActiveState
        if (previous !== next && !transitions[previous].includes(next)) return false
        this.phase = next
        return true
    }

    finish(id: number, failed = false): boolean {
        if (!this.isCurrent(id)) return false
        this.activeId = null
        this.phase = failed ? "unavailable" : "idle"
        return true
    }
}
