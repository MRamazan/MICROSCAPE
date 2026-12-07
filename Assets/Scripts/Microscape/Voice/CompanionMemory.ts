export class CompanionMemory {
    confirmedId: string | null = null
    readonly rejected = new Set<string>()
    private readonly turns: { user: string, assistant: string }[] = []
    private readonly topics: { typeId: string, topic: string | null }[] = []

    clearSpecimenContext(): void {
        this.confirmedId = null
        this.rejected.clear()
        this.topics.length = 0
    }

    rememberTurn(user: string, assistant: string): void {
        if (!user && !assistant) return
        this.turns.push({ user, assistant })
        if (this.turns.length > 4) this.turns.shift()
    }

    rememberTopic(typeId: string, topic: string | null): void {
        const index = this.topics.findIndex(item => item.typeId === typeId && item.topic === topic)
        if (index >= 0) this.topics.splice(index, 1)
        this.topics.push({ typeId, topic })
        if (this.topics.length > 4) this.topics.shift()
    }

    get turnCount(): number { return this.turns.length }
    get recentTopics(): readonly { typeId: string, topic: string | null }[] { return this.topics.slice() }
}
