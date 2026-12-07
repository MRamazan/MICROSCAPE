export interface TranscriptMessage {
    readonly session: number
    readonly turn: number
    readonly role: "learner" | "assistant"
    readonly text: string
    readonly incomplete?: boolean
    readonly audio?: { duration: number, queuedUntil: number, complete: boolean }
}

export const transcriptLimit = 800

export function appendTranscript(current: string, incoming: string): string {
    if (!incoming || incoming === current) return current
    if (incoming.startsWith(current)) return incoming.slice(0, transcriptLimit)
    const prefixLimit = Math.min(120, current.length, incoming.length)
    for (let overlap = prefixLimit; overlap >= 14; overlap--) {
        if (current.endsWith(incoming.slice(0, overlap))) {
            return (current + incoming.slice(overlap)).slice(0, transcriptLimit)
        }
    }
    return (current + incoming).slice(0, transcriptLimit)
}
