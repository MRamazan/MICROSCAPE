import { specimenCatalog } from "../SpecimenCatalog"
import { knowledge, knowledgeFor } from "./BiologyKnowledge"

export const references = ["selection", "recent_extraction", "previous", "inspection", "hovered"]
export const shapes = ["oval", "round", "folded", "stacked", "threadlike", "tube-shaped"]

function normalize(text: string): string {
    return text.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' -]+/g, " ").replace(/\s+/g, " ").trim()
}

const anatomyNames = Array.from(knowledge, ([id, entry]) => ({
    id, names: [id.replace(/-/g, " "), entry.name, ...entry.aliases].map(normalize),
}))

const localAnatomyNames = new Map(specimenCatalog.map(specimen => [specimen.id, specimen.anatomy.map(part => ({
    id: part.typeId,
    names: [part.typeId.replace(/-/g, " "), part.name, ...(knowledgeFor(part.typeId, specimen.id)?.aliases ?? [])].map(normalize),
}))]))

export function namedAnatomy(text: string, specimenId?: string): string | undefined {
    const padded = " " + normalize(text) + " "
    const namesForScene = specimenId ? localAnatomyNames.get(specimenId) ?? [] : []
    return [...namesForScene, ...anatomyNames].flatMap(({ id, names }) => names.filter(name => padded.includes(" " + name + " "))
        .map(name => ({ id, length: name.length }))).sort((first, second) => second.length - first.length)[0]?.id
}

export function contextualReference(text: string): string | undefined {
    const phrase = normalize(text)
    if (/\b(?:i|we) (?:just )?(?:pulled|took|tugged) (?:it )?out\b|\b(?:i|we) (?:just )?(?:extracted|detached|removed)\b|\bwhat did (?:i|we) (?:just )?(?:pull|take) out\b/.test(phrase)) {
        return "recent_extraction"
    }
    if (/\b(?:i|we) (?:just )?(?:selected|clicked|highlighted)\b|\b(?:my|the) selection\b/.test(phrase)) return "selection"
    if (/\b(?:other one|same one|one we talked about|one (?:i|we) left over there)\b/.test(phrase)) return "previous"
    if (/\b(?:this|it|those folds|that one|selected(?: organelle| structure| part)?)\b/.test(phrase)) return "inspection"
    return undefined
}

export function spokenAppearance(text: string) {
    const phrase = normalize(text)
    const colors = /\b(reddish-orange|reddish orange|blue-green|yellow-green|orange|coral|peach|gold|golden|yellow|lavender|blue|purple|violet|pink|rose|red|green|teal|olive|sage)\b/.exec(phrase)
    const form = /\b(oval|bean-shaped|round|rounded|folded|stacked|threadlike|tube-shaped|tubular)\b/.exec(phrase)?.[1]
    const shape = form === "bean-shaped" ? "oval" : form === "rounded" ? "round" : form === "tubular" ? "tube-shaped" : form
    return { color: colors?.[1]?.replace("reddish orange", "reddish-orange"), shape }
}

export function confirmationReply(text: string): "accept" | "reject" | "cancel" | null {
    const phrase = normalize(text)
    if (/^(?:never mind|nevermind|forget it|cancel|leave it)(?:$| )/.test(phrase)) return "cancel"
    if (/^(?:no|nope|not that one|not this one|the other one|the one underneath)(?:$| )/.test(phrase)) return "reject"
    if (/^(?:yes|yeah|yep|exactly|that's it|that's the one|correct|right)(?:$| )/.test(phrase)
        && !/\b(?:not|no|different|other one)\b/.test(phrase)) return "accept"
    return null
}

const actions = {
    restore_instance: /^(?:restore\b|return\b|(?:put|bring)\b.{0,66}\bback\b)/,
    locate_instance: /^(?:locate\b|find\b|help (?:me |us )?find\b|where (?:is|did|are)\b|point (?:me |us )?(?:to|toward)\b)/,
    highlight_instance: /^(?:show\b|highlight\b|point (?:me |us )?to\b|select\b|where (?:is|are)\b)/,
    clear_highlights: /^(?:clear\b|deselect\b|remove\b.{0,36}\bhighlight\b|unhighlight\b)/,
    reset_specimen: /^(?:reset\b|(?:recenter|re-centre|recentre)\b)/,
    inspect_instance: /^(?:take\b|pull\b|extract\b|detach\b|inspect\b|let me inspect\b|rotate\b|turn\b|spin\b|keep\b|make\b|enlarge\b|shrink\b|resize\b|reduce\b|set\b|slow\b|speed\b|reverse\b|stop\b)/,
    get_anatomy_info: /^(?:tell|explain|what|why|how)\b/,
} as const

function command(text: string): string {
    return normalize(text).replace(/^(?:(?:okay|ok|please|hey|microscape) )+/, "")
        .replace(/^(?:(?:can|could|would|will) you |(?:can|could) we |i (?:want|need) you to )/, "")
        .replace(/^please /, "")
}

function clauses(text: string): string[] {
    return text.split(/\b(?:(?:and\s+)?then|and(?=\s+(?:please\s+)?(?:show|highlight|locate|find|tell|explain|put|bring|return|restore|clear|reset)\b))\b/i)
        .map(phrase => phrase.trim()).filter(Boolean)
}

export function actionIndex(name: string, text: string): number {
    const pattern = actions[name as keyof typeof actions]
    return pattern ? clauses(text).findIndex(phrase => {
        const direct = command(phrase)
        return !/\b(?:don't|do not|without|instead of)\b/.test(direct) && pattern.test(direct)
    }) : -1
}

export function actionUtterance(name: string, text: string): string {
    const parts = clauses(text)
    const index = actionIndex(name, text)
    if (index >= 0) return parts[index]
    if (name === "get_anatomy_info") return parts.find(phrase => /^(?:tell|explain|what|why|how)\b/.test(command(phrase))) ?? text
    return text
}

export function orderedActionCalls<T extends { name: string }>(calls: T[], utterance: string): void {
    const actions = calls.map((call, slot) => ({ call, slot, order: call?.name ? actionIndex(call.name, utterance) : -1 }))
        .filter(entry => entry.order >= 0)
    const ranked = actions.slice().sort((left, right) => left.order - right.order || left.slot - right.slot)
    actions.forEach((entry, index) => { calls[entry.slot] = ranked[index].call })
}

export function refersToAmbiguousObject(text: string): boolean {
    return /\b(?:that|this|which|what is|what's)\b/i.test(text)
        && (!!spokenAppearance(text).color || !!spokenAppearance(text).shape || /\bthat (?:thing|object|one)\b/i.test(text))
}
