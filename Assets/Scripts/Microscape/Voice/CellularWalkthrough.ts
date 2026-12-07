import type { SpecimenWorkspace } from "../SpecimenWorkspace"
import { knowledgeFor } from "./BiologyKnowledge"
import { walkthroughPlan } from "./WalkthroughPlans"

export const walkthroughActions = ["start", "pause", "resume", "repeat", "next", "previous", "stop", "get_status"] as const
export const walkthroughDepths = ["quick", "normal", "detailed"] as const
type Depth = typeof walkthroughDepths[number]

export class CellularWalkthrough {
    private tour: { process: string, revision: number, specimen: string, depth: Depth,
        steps: NonNullable<ReturnType<typeof walkthroughPlan>>, index: number, completed: Set<number> } | null = null
    private phase: "idle" | "preparing" | "narrating" | "paused" | "completed" = "idle"
    private generation = 0

    constructor(private readonly workspace: SpecimenWorkspace) {}

    get active() { return this.tour !== null }
    get currentType() { return this.tour?.steps[this.tour.index].types[0] }
    get valid() { return !!this.tour && this.workspace.walkthroughAvailable && this.tour.revision === this.workspace.specimenRevision }
    get status() {
        const tour = this.tour
        const step = tour?.steps[tour.index]
        return { phase: this.phase, specimenId: tour?.specimen, process: tour?.process, stepId: step?.id,
            anatomy: step?.types.map(type => knowledgeFor(type, tour!.specimen)?.name ?? type).join(" and "),
            step: tour ? tour.index + 1 : 0, total: tour?.steps.length ?? 0, completedSteps: tour?.completed.size ?? 0,
            highlightedIds: this.workspace.walkthroughHighlightIds }
    }

    get segment() {
        const tour = this.tour
        if (!tour || (this.phase !== "preparing" && this.phase !== "narrating")) return null
        const step = tour.steps[tour.index]
        const facts = step.types.map(type => {
            const entry = knowledgeFor(type, tour.specimen)
            return entry ? { name: entry.name, role: entry.role, detail: tour.depth === "detailed" ? entry.description : undefined } : null
        })
        const sentenceCount = tour.depth === "quick" ? 1 : tour.depth === "detailed" ? 3 : 2
        return { token: this.generation, stepId: step.id, specimenId: tour.specimen, specimenName: this.workspace.activeDefinition.name,
            facts, objective: step.objective, sentences: sentenceCount,
            highlightAvailable: this.workspace.getAnatomicalInstances().some(part =>
                part.definition.selectable && step.types.includes(part.definition.typeId)) }
    }

    start(process: string, depth: Depth): boolean {
        const specimen = this.workspace.activeDefinition.id
        const steps = walkthroughPlan(specimen, process)
        const types = new Set(this.workspace.getAnatomicalInstances().map(part => part.definition.typeId))
        if (!this.workspace.walkthroughAvailable || !steps?.length
            || steps.some(step => step.types.some(type => !types.has(type)))) return false
        this.stop()
        this.tour = { specimen, process, depth, revision: this.workspace.specimenRevision, steps, index: 0, completed: new Set() }
        this.phase = "preparing"
        return true
    }

    control(action: string): boolean {
        if (!this.tour) return false
        if (action === "stop") { this.stop(); return true }
        if (!this.valid) { this.stop(); return false }
        if (!["pause", "resume", "repeat", "next", "previous"].includes(action)) return false
        if (action === "next" && this.tour.index + 1 >= this.tour.steps.length) return false
        if (action === "previous" && this.tour.index === 0) return false
        if (action === "resume" && this.phase !== "paused") return false
        this.generation++
        if (action === "pause") { this.phase = "paused"; return true }
        if (action === "next") this.tour.index++
        if (action === "previous") this.tour.index--
        this.workspace.setWalkthroughHighlight([])
        this.phase = "preparing"
        return true
    }

    beginPlayback(token: number): boolean {
        if (!this.valid || token !== this.generation || this.phase !== "preparing") return false
        this.workspace.setWalkthroughHighlight(this.tour!.steps[this.tour!.index].types)
        this.phase = "narrating"
        return true
    }

    playbackDrained(token: number): boolean {
        if (!this.valid || token !== this.generation || this.phase !== "narrating") return false
        const tour = this.tour!
        tour.completed.add(tour.index)
        if (tour.index + 1 === tour.steps.length) {
            this.stop("completed")
        } else {
            this.control("next")
        }
        return true
    }

    stop(phase: "idle" | "completed" = "idle"): void {
        if (this.tour) this.workspace.setWalkthroughHighlight([])
        this.tour = null
        this.phase = phase
        this.generation++
    }
}
