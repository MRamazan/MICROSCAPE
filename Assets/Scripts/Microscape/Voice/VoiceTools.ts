import type { GeminiTypes } from "RemoteServiceGateway.lspkg/HostedExternal/GoogleGenAITypes"
import type { SpecimenWorkspace } from "../SpecimenWorkspace"
import { knowledgeFor, mitochondrialTerms } from "./BiologyKnowledge"
import { directions, rankAnatomy, spokenDirection } from "../SpatialTargetResolver"
import { CompanionMemory } from "./CompanionMemory"
import { inspectionOperations, inspectionRotationSpeed } from "../AnatomyInspection"
import type { InspectionRequest } from "../AnatomyInspection"
import { CellularWalkthrough, walkthroughActions, walkthroughDepths } from "./CellularWalkthrough"
import { walkthroughProcesses } from "./WalkthroughPlans"
import { actionIndex, actionUtterance, confirmationReply, contextualReference, namedAnatomy,
    references, refersToAmbiguousObject, shapes, spokenAppearance } from "./VoiceReference"

const string = (description: string) => ({ type: "string", description })
const choice = (description: string, values: string[]) => ({ type: "string", description, enum: values })
const intentions = ["show", "propose", "correct", "confirm"]
const relations = ["left", "right", "above", "below", "nearer", "farther"]
const extractedActions = ["locate_instance", "restore_instance"]
const shapeWords: Record<string, RegExp> = {
    oval: /oval/, round: /round|sphere/, folded: /fold|cutaway with.*inner folds/, stacked: /stack/,
    threadlike: /strands|fibers/, "tube-shaped": /tubes|tubules|cylinders/,
}
const targetProperties = {
    instance_id: string("Stable ID from scene context when explicitly identifying an instance."),
    anatomy_type_id: string("Exact anatomy type ID."),
    color: string("Educational color such as orange."),
    shape: choice("Learner's description of the pictured shape.", shapes),
    direction: choice("The learner's direction. The application ranks current geometry.", directions),
    attachment: choice("Apply if the learner specifies an attached or extracted structure.", ["attached", "extracted"]),
    reference: choice("Use inspection for this, selection for the one they selected, recent_extraction for the one they pulled out, or previous for a follow-up.", references),
    space: choice("Use world only if the learner explicitly requests world axes.", ["view", "world"]),
    relation: choice("Relationship to the previous or rejected candidate.", relations),
}

export const declarations: GeminiTypes.Common.FunctionDeclaration[] = [
    {
        name: "cellular_walkthrough",
        description: "Start or control a read-only tour of the active virtual specimen. The app selects the current specimen automatically. Explain just the returned segment. The application advances automatically.",
        parameters: { type: "object", required: ["action"], properties: {
            action: choice("Walkthrough action requested by the learner.", [...walkthroughActions]),
            process: choice("Local educational plan for start.", [...walkthroughProcesses]),
            depth: choice("Requested explanation depth for start.", [...walkthroughDepths]),
        } },
    },
    {
        name: "get_scene_context",
        description: "Read the fresh selection, inspection target, recent manual or AI actions, attachments, and camera-relative virtual anatomy. Use summary for the current interaction.",
        parameters: {
            type: "object",
            properties: { anatomy_type_id: targetProperties.anatomy_type_id, detail: choice("Use summary to omit spatial inventory.", ["summary", "geometry"]) },
        },
    },
    {
        name: "get_anatomy_info",
        description: "Read verified facts. For 'What does this do?' use inspection immediately. For 'What did I just take out?' use recent_extraction. Call before answering.",
        parameters: {
            type: "object",
            properties: {
                anatomy_type_id: string("Exact anatomy type ID."),
                instance_id: string("Stable ID of the anatomical instance."),
                reference: targetProperties.reference,
                show_card: choice("Show the factual card for an explicit information request.", ["yes"]),
                topic: choice("Optional term to explain for a mitochondrion.", ["atp", "cristae"]),
            },
        },
    },
    {
        name: "highlight_instance",
        description: "Highlight one actual structure. Show for an explicit request. Propose for an ambiguous reference and ask for confirmation. Correct a rejected candidate using a supplied relation or specific target. Confirm if the learner accepts the pending target.",
        parameters: {
            type: "object",
            properties: {
                intent: choice("How the learner referred to the target.", intentions),
                ...targetProperties,
            },
            required: ["intent"],
        },
    },
    {
        name: "clear_highlights",
        description: "Clear the current highlight and pending confirmation when requested.",
        parameters: { type: "object", properties: {} },
    },
    {
        name: "resolve_anatomical_reference",
        description: "Resolve a spatial descriptor using fresh geometry and recent interactions without changing the scene.",
        parameters: { type: "object", properties: targetProperties },
    },
    {
        name: "cancel_confirmation",
        description: "Dismiss the pending target when the learner cancels or clearly changes the subject.",
        parameters: { type: "object", properties: {} },
    },
    {
        name: "reset_specimen",
        description: "Reset only the whole cell's position, rotation and scale. Detached anatomy stays where it is. Use only on an explicit request.",
        parameters: { type: "object", properties: { explicit_request: choice("Confirm explicit learner intent.", ["yes"]) }, required: ["explicit_request"] },
    },
    {
        name: "inspect_instance",
        description: "Manipulate one real extractable assembly following an explicit request. For take out, enlarge and rotate use guided_inspection. Rotate or resize an already detached assembly without moving it. A pending inspection may be accepted with confirmation accept. For a correction use highlight_instance correct before asking again.",
        parameters: {
            type: "object",
            properties: {
                ...targetProperties,
                operation: choice("Only the operation requested by the learner.", [...inspectionOperations]),
                explicit_request: choice("Use yes only for an explicit request.", ["yes"]),
                confirmation: choice("Accept the currently pending inspection only after the learner confirms it.", ["accept"]),
                magnification: { type: "number", description: "0.55 to 2. Use 1 absolute for normal. Guided default 1.7." },
                scale_mode: choice("Absolute relative to native scale at 1× specimen, or a factor of the current assembly scale.", ["absolute", "relative"]),
                angle_degrees: { type: "number", description: "15 to 360 degrees for a finite rotation. Default 360." },
                speed_degrees_per_second: { type: "number", description: `Set only for an explicitly requested pace, from ${inspectionRotationSpeed.minimum} to ${inspectionRotationSpeed.fullTurn} degrees per second. By default, a full turn takes four seconds and a continuous spin uses ${inspectionRotationSpeed.continuous} degrees per second.` },
                rotation_direction: choice("Rotation direction about the upright axis.", ["clockwise", "counterclockwise", "reverse"]),
            },
            required: ["operation", "explicit_request"],
        },
    },
    ...extractedActions.map((name): GeminiTypes.Common.FunctionDeclaration => ({
        name,
        description: name === "locate_instance" ? "Point toward an extracted instance without moving it."
            : "Return an extracted organelle to its native parent and pose. Wait for the result before starting a dependent action.",
        parameters: {
            type: "object",
            properties: { instance_id: targetProperties.instance_id, anatomy_type_id: targetProperties.anatomy_type_id,
                reference: targetProperties.reference,
                ...(name === "restore_instance" ? { scope: choice("Use all_extracted only if the learner explicitly asks to restore every detached part.", ["all_extracted"]) } : {}),
                explicit_request: choice("Use yes only when the learner directly requests this action.", ["yes"]) },
            required: ["explicit_request"],
        },
    })),
]
const methods = declarations.map(tool => tool.name)

export const assistantInstructions = [
    "You are MICROSCAPE's spatial biology Assistant. Speak only natural, everyday English, like a knowledgeable friend exploring biology with the learner.",
    "For an ordered process or whole-specimen explanation, call cellular_walkthrough start on the active virtual specimen. This does not require a camera image. If you are unsure which specimen is open, read get_scene_context instead of asking the learner to look at a specimen. For the returned segment or a MICROSCAPE walkthrough segment message, speak only that segment in the specified number of sentences. Use its facts and objective, acknowledge unavailable highlighting when useful, and never call any tool during that narration. The app handles highlighting and progression. On pause, resume, repeat, previous, next or stop requests call cellular_walkthrough. Physical inspection requires a separate explicit learner request.",
    "If the learner speaks another language, ask in English for them to continue in English.",
    "Keep confirmations and simple actions brief. Usually give one or two short sentences and 10 to 35 words. For a substantive biology question, include a verified mechanism or why it matters. Add detail when asked. Use natural contractions.",
    "For example, when asked about mitochondrial folds: Those folds are called cristae. They give the inner membrane more space for the proteins that make ATP. ATP helps power much of what the cell does.",
    "Allow silence. Avoid unsolicited topics, repetitive questions, long monologues, textbook narration, and forced enthusiasm.",
    "Before speaking on any request like 'What does this do?', call get_anatomy_info with reference inspection. Only ask what the learner means if that tool has no target. For what they just pulled out, call it with reference recent_extraction. Use the returned attachment state. For follow-ups such as folds, use the current inspection or previous reference. The colors are illustrative and cristae cannot be highlighted separately.",
    "Use get_scene_context for current virtual specimen information. Right, up and forward are relative to the learner's current camera. Approximate screen projection cannot tell where their eyes are looking or what is occluded.",
    "For spatial requests, pass the learner’s direction and semantic constraints to highlight_instance. The application ranks fresh geometry. Omit instance_id when there is a direction. For this object, use reference selection in the relevant tool. If the result asks for confirmation, wait for the reply.",
    "Use highlight_instance for a real scene action. Call it with intent show for an explicit request. For a color or spatial reference with several possible objects, use intent propose and ask a brief question such as 'This one?' after the tool succeeds. Wait for confirmation before explaining the ambiguous target.",
    "If corrected, use the previous candidate and fresh scene context. Call highlight_instance with intent correct and the learner's relative relation if given. Use a different valid candidate and ask for confirmation again. If confirmed, call intent confirm before explaining and remember the target for follow-ups.",
    "For an explicit request to locate or find an extracted part, call locate_instance even if it is already in view. For 'put it back' call restore_instance. If there are two actions, use separate calls in the requested order, wait for a restoration result, and use fresh scene state for the next action. Explain only the parts that actually succeeded.",
    "Use restore_instance with scope all_extracted only when they explicitly ask to return every detached part. Wait for the verified result before reporting completion.",
    "For an explicit request to inspect an assembly, use inspect_instance with guided_inspection. For extraction, resizing, or rotation alone use the corresponding single operation. Do not detach merely to answer a biology question. Use relative 1.3 for bigger or 0.75 for smaller unless a factor is requested. Ask whether the learner means the proposed target when the result requires confirmation. On acceptance call inspect_instance again with confirmation accept. A positioning or rotating result means motion has started and can continue while you speak. Use get_scene_context summary to check the latest inspection state. State any reduced magnification or unavailable placement plainly.",
    "Use actual tool results. Never invent a target, position, or successful action. Mention neither tools nor internal reasoning. For a pending candidate, yeah, yep and that's it can confirm. Use cancel_confirmation for never mind. A new specific topic can move on.",
].join(" ")

type SceneContext = NonNullable<ReturnType<SpecimenWorkspace["getSceneContext"]>>
type Instance = SceneContext["instances"][number]
type Args = Record<string, unknown>
export type ToolResult = { readonly ok: boolean, readonly [key: string]: unknown }

function invalid(code: string, reason: string): ToolResult {
    return { ok: false, code, reason }
}

function matchesKeys(args: Args, allowed: string[]): boolean {
    return Object.keys(args).every(key => allowed.includes(key)
        && typeof args[key] === "string"
        && (args[key] as string).trim().length > 0
        && (args[key] as string).length <= 72)
}

function colorAliases(instance: Instance): readonly string[] {
    return instance.typeId === "mitochondrion"
        ? [instance.visualColor, "coral", "orange", "reddish-orange", "peach"]
        : [instance.visualColor]
}

function roundPosition(position: Record<string, number>): Record<string, number> {
    return Object.fromEntries(Object.entries(position).map(([axis, value]) => [axis, Math.round(value * 10) / 10]))
}

export class VoiceTools {
    readonly walkthrough: CellularWalkthrough
    private lastActionTarget: string | null = null
    private pendingInspection: { id: string, request: InspectionRequest } | null = null
    private restoreBatch: { first: string, active: string, remaining: string[], completed: string[] } | null = null
    private readonly initialSpecimenRevision: number

    constructor(private readonly workspace: SpecimenWorkspace, private readonly isCurrent: () => boolean,
        private readonly memory = new CompanionMemory(), private readonly strict = false) {
        this.initialSpecimenRevision = workspace.specimenRevision
        this.walkthrough = new CellularWalkthrough(workspace)
    }

    get conversation() {
        return {
            previousInstanceId: this.workspace.interaction.recentIds[0] ?? null,
            confirmedInstanceId: this.memory.confirmedId,
            pendingInstanceId: this.workspace.interaction.pendingId,
            rejectedInstanceIds: Array.from(this.memory.rejected),
        }
    }

    rememberTurn(user: string, assistant: string): void {
        if (!this.isCurrent() || (!user && !assistant)) return
        this.memory.rememberTurn(user, assistant)
    }

    get turnCount(): number { return this.memory.turnCount }

    beginTurn(): void { this.lastActionTarget = null }
    cancelRestoreBatch(): void { this.restoreBatch = null }

    restorationResult(id: string): ToolResult | null {
        if (!this.isCurrent()) return invalid("stale_session", "The voice session has ended.")
        if (this.initialSpecimenRevision !== this.workspace.specimenRevision) return invalid("stale_specimen", "The active specimen changed.")
        const batch = this.restoreBatch?.first === id ? this.restoreBatch : null
        const state = this.workspace.restorationState(batch?.active ?? id)
        if (state === "restoring") return null
        if (batch) {
            if (state === "restored") {
                batch.completed.push(batch.active)
                const next = batch.remaining.shift()
                if (next && this.workspace.restore(next, true, "ai")) {
                    batch.active = next
                    return null
                }
                this.restoreBatch = null
                if (!next) return { ok: true, status: "restored", instanceIds: batch.completed }
            }
            this.restoreBatch = null
            return { ...invalid("restore_incomplete", "The batch stopped before all detached parts returned."),
                restoredInstanceIds: batch.completed }
        }
        if (state === "restored") return { ok: true, instanceId: id, status: "restored" }
        return invalid("restore_incomplete", "The organelle did not return to its native pose.")
    }

    execute(name: string, args: unknown, utterance = ""): ToolResult {
        if (!this.isCurrent()) return invalid("stale_session", "The voice session has ended.")
        if (this.initialSpecimenRevision !== this.workspace.specimenRevision) return invalid("stale_specimen", "The active specimen changed.")
        if (!methods.includes(name)) return invalid("unsupported_tool", "This tool is not available.")
        if (args !== undefined && (!args || typeof args !== "object" || Array.isArray(args))) {
            return invalid("invalid_arguments", "Arguments must be an object.")
        }
        const input = (args ?? {}) as Args
        if (name === "cellular_walkthrough") {
            const { action, process, depth, specimen_id } = input
            if (!matchesKeys(input, ["action", "process", "depth", "specimen_id"])) {
                return invalid("invalid_arguments", "Use only nonempty string fields. Omit optional fields that you do not need.")
            }
            if (!walkthroughActions.includes(action as typeof walkthroughActions[number])) {
                return invalid("invalid_arguments", "Choose a supported walkthrough action such as start.")
            }
            if (specimen_id && specimen_id !== this.workspace.activeDefinition.id) {
                return invalid("invalid_arguments", "Omit specimen_id to use the currently active specimen.")
            }
            if (action !== "start" && (process || depth)) {
                return invalid("invalid_arguments", "Only the start action accepts process and depth.")
            }
            if (action === "get_status") return { ok: true, walkthrough: this.walkthrough.status }
            if (this.strict && !utterance.trim()) return this.intentRequired()
            if (action === "start") {
                const plan = (process ?? "overview") as typeof walkthroughProcesses[number]
                const level = (depth ?? "normal") as typeof walkthroughDepths[number]
                if (!walkthroughProcesses.includes(plan) || !walkthroughDepths.includes(level)) {
                    return invalid("invalid_arguments", "Choose a supported process and depth.")
                }
                if (!this.workspace.walkthroughAvailable) {
                    return invalid("tour_unavailable", "The active workspace is busy or closed. Wait for the current interaction to finish, or open a specimen from the gallery.")
                }
                if (!this.walkthrough.start(plan, level)) {
                    return invalid("tour_unavailable", "This lesson is unavailable for " + this.workspace.activeDefinition.name + ". Offer its overview instead.")
                }
            } else if (!this.walkthrough.control(action as string)) {
                return invalid("tour_unavailable", "That walkthrough action is unavailable at this step.")
            }
            return { ok: true, walkthrough: this.walkthrough.status, segment: this.walkthrough.segment }
        }
        const scene = this.workspace.getSceneContext()
        if (!scene) return invalid("scene_unavailable", "The specimen is still initializing.")

        const spatialAction = !["get_scene_context", "get_anatomy_info", "resolve_anatomical_reference"].includes(name)
            || input.show_card === "yes"
        if (this.walkthrough.active && spatialAction && name !== "inspect_instance") {
            return invalid("tour_read_only", "Use the walkthrough controls or stop the tour before changing the scene.")
        }
        if (scene.manipulation && spatialAction) return invalid("manual_manipulation", "The learner is moving the specimen. Wait for release.")
        const phrase = actionUtterance(name, utterance)

        switch (name) {
            case "get_scene_context":
                if (!matchesKeys(input, ["anatomy_type_id", "detail"]) || (input.detail && !["summary", "geometry"].includes(input.detail as string))) {
                    return invalid("invalid_arguments", "Use an optional anatomy type and detail level.")
                }
                if (input.anatomy_type_id && !scene.instances.some(instance => instance.typeId === input.anatomy_type_id)) {
                    return invalid("unknown_type", "The anatomy type is unavailable.")
                }
                const state = this.workspace.interaction
                return {
                    ok: true, specimenId: scene.specimenId, specimenName: scene.specimenName,
                    specimenClassification: scene.specimenClassification, highlightedInstanceId: scene.highlightedInstanceId,
                    selectedInstanceId: scene.selectedInstanceId, hoveredInstanceId: scene.hoveredInstanceId,
                    inspectionInstanceId: this.focus(scene, "inspection")?.id ?? null,
                    lastExtractedInstanceId: state.lastExtractedId, lastManipulatedInstanceId: state.lastManipulatedId,
                    extractedInstanceIds: state.extractedIds, recentInteractions: state.recentInteractions,
                    recentTopics: this.memory.recentTopics,
                    manipulation: scene.manipulation, confirmation: this.conversation,
                    automaticInspection: this.workspace.automaticInspection,
                    walkthrough: this.walkthrough.status,
                    projectionNote: "A projected center inside the view is an estimate without occlusion or eye tracking.",
                    instances: input.detail === "summary" ? undefined : scene.instances
                        .filter(instance => !input.anatomy_type_id || instance.typeId === input.anatomy_type_id)
                        .map(instance => {
                            return {
                                id: instance.id, anatomyTypeId: instance.typeId, name: instance.name,
                                educationalColors: colorAliases(instance), selectable: instance.selectable,
                                attachment: instance.attached ? "attached" : "extracted",
                                worldPositionCm: roundPosition(instance.worldPositionCm),
                                viewerPositionCm: roundPosition(instance.viewerPositionCm),
                                centerInFrame: instance.centerInFrame, projectedCenter: instance.projectedCenter, projectedBounds: instance.projectedBounds,
                                intersectsFrame: instance.intersectsFrame, extractable: instance.extractable,
                            }
                        }),
                }
            case "get_anatomy_info":
                return this.info(scene, input, phrase, phrase !== utterance && actionIndex("locate_instance", utterance) >= 0)
            case "resolve_anatomical_reference":
                if (input.intent !== undefined) return invalid("invalid_arguments", "Resolve takes target descriptors only.")
                return this.highlight(scene, { ...input, intent: "propose" }, phrase, true)
            case "highlight_instance": {
                const result = this.highlight(scene, input, phrase)
                const candidate = this.workspace.interaction.pendingId
                if (result.ok && input.intent === "correct" && this.pendingInspection?.id === scene.pendingInstanceId && candidate) {
                    this.pendingInspection = { id: candidate, request: this.pendingInspection.request }
                } else if (result.ok) this.pendingInspection = null
                return result
            }
            case "clear_highlights": {
                if (!matchesKeys(input, [])) return invalid("invalid_arguments", "Clear takes no arguments.")
                if (this.strict && actionIndex(name, phrase) < 0) return this.intentRequired()
                const result = this.workspace.clearHighlight("ai")
                if (result.ok) {
                    this.memory.rejected.clear()
                }
                return result
            }
            case "cancel_confirmation": {
                if (!matchesKeys(input, [])) return invalid("invalid_arguments", "Cancel takes no arguments.")
                const reply = confirmationReply(phrase)
                const type = namedAnatomy(phrase, scene.specimenId)
                const pending = scene.instances.find(item => item.id === scene.pendingInstanceId)
                if (!pending) return invalid("confirmation_mismatch", "There is no candidate to cancel.")
                if (this.strict && reply !== "cancel" && reply !== "reject" && (!type || pending.typeId === type)) {
                    return this.intentRequired()
                }
                if (reply === "reject") this.memory.rejected.add(pending.id)
                else this.memory.rejected.clear()
                this.workspace.clearProposal()
                return { ok: true, status: "confirmation_cleared" }
            }
            case "reset_specimen":
                if (!matchesKeys(input, ["explicit_request"]) || input.explicit_request !== "yes"
                    || ((this.strict || !!phrase) && (actionIndex(name, phrase) < 0
                        || !/\b(?:cell|specimen|workspace|pose|view|center|default|recenter|recentre|re-centre|everything)\b/i.test(phrase)))) {
                    return this.intentRequired()
                }
                if (!this.workspace.resetPose("ai")) return invalid("reset_unavailable", "The cell pose could not be reset.")
                this.workspace.clearProposal()
                this.memory.rejected.clear()
                return { ok: true, status: "specimen_pose_reset" }
            case "locate_instance":
            case "restore_instance":
                return this.extractedAction(name, scene, input, phrase)
            case "inspect_instance":
                return this.inspect(scene, input, phrase)
            default:
                return invalid("unsupported_tool", "This tool is not available.")
        }
    }

    private intentRequired(): ToolResult {
        return invalid("explicit_request_required", "Wait for a clear learner request for this action.")
    }

    private inspect(scene: SceneContext, args: Args, phrase: string): ToolResult {
        const { magnification, scale_mode, angle_degrees, speed_degrees_per_second, rotation_direction,
            operation, explicit_request, confirmation, ...target } = args
        const within = (value: unknown, min: number, max: number): value is number =>
            typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
        if (!inspectionOperations.includes(operation as InspectionRequest["operation"]) || explicit_request !== "yes"
            || !matchesKeys(target, Object.keys(targetProperties))
            || (magnification !== undefined && !within(magnification, 0.55, 2))
            || (angle_degrees !== undefined && !within(angle_degrees, 15, 360))
            || (speed_degrees_per_second !== undefined
                && !within(speed_degrees_per_second, inspectionRotationSpeed.minimum, inspectionRotationSpeed.fullTurn))
            || (scale_mode !== undefined && scale_mode !== "absolute" && scale_mode !== "relative")
            || (rotation_direction !== undefined && !["clockwise", "counterclockwise", "reverse"].includes(rotation_direction as string))
            || (confirmation !== undefined && confirmation !== "accept")) {
            return invalid("invalid_arguments", "Use a supported inspection operation and bounded settings.")
        }
        const request: InspectionRequest = { operation: operation as InspectionRequest["operation"],
            magnification: magnification as number | undefined, scaleMode: scale_mode as InspectionRequest["scaleMode"],
            angle: angle_degrees as number | undefined, speed: speed_degrees_per_second as number | undefined,
            direction: rotation_direction as InspectionRequest["direction"] }
        const rotating = request.operation === "rotate_once" || request.operation === "rotate_continuously"
        const changing = request.operation === "adjust_rotation" || request.operation === "stop_rotation"
        const guided = request.operation === "guided_inspection"
        if ((request.angle !== undefined && request.operation !== "rotate_once" && !guided)
            || ((request.magnification !== undefined || request.scaleMode) && request.operation !== "resize" && !guided)
            || ((request.speed !== undefined || request.direction) && !rotating && !guided && request.operation !== "adjust_rotation")
            || (request.direction === "reverse" && request.operation !== "adjust_rotation")
            || (request.operation === "adjust_rotation" && request.speed === undefined && !request.direction)) {
            return invalid("invalid_arguments", "These settings do not apply to that operation.")
        }
        if (confirmation === "accept") {
            const pending = this.pendingInspection
            if (!pending || pending.id !== scene.pendingInstanceId || confirmationReply(phrase) !== "accept") {
                return invalid("confirmation_mismatch", "There is no matching inspection to confirm.")
            }
            this.pendingInspection = null
            return this.executeInspection(pending.id, pending.request)
        }
        const detachIntent = /\b(?:extract|detach|(?:pull|take)\b.{0,55}\bout)\b/i.test(phrase)
        const rotateIntent = /\b(?:rotat(?:e|ing|ion)|spin(?:ning)?|turn(?:ing)?|revol(?:ve|ution)|keep (?:it )?going)\b/i.test(phrase)
        const resizeIntent = /\b(?:resize|enlarge|shrink|reduce|magnif\w*|bigger|larger|smaller|size|\d+(?:\.\d+)?\s*(?:x|times))\b/i.test(phrase)
        const allowed = guided ? /\binspect\b/i.test(phrase) || (detachIntent && rotateIntent && resizeIntent)
            : request.operation === "extract" ? detachIntent : request.operation === "resize" ? resizeIntent
            : request.operation === "adjust_rotation" ? /\b(?:slower|faster|slow|speed|reverse|opposite|other way|clockwise|counterclockwise)\b/i.test(phrase)
            : request.operation === "stop_rotation" ? /\bstop\b/i.test(phrase) : rotateIntent
        if (!allowed || actionIndex("inspect_instance", phrase) < 0) return this.intentRequired()
        if (scene.pendingInstanceId) return invalid("confirmation_pending", "Confirm, correct, or cancel the pending target before starting motion.")
        if (target.instance_id && !scene.instances.some(item => item.id === target.instance_id)) {
            return invalid("invalid_target", "The requested instance is unavailable in this specimen.")
        }
        if (changing) {
            const id = this.workspace.rotatingInspectionId
            const item = scene.instances.find(instance => instance.id === id)
            const type = namedAnatomy(phrase, scene.specimenId) ?? target.anatomy_type_id
            if (!id || (type && item?.typeId !== type) || (target.instance_id && target.instance_id !== id)) {
                return invalid("no_rotation", "That assembly has no active inspection motion.")
            }
            return this.executeInspection(id, request)
        }
        const reference = contextualReference(phrase) ?? target.reference as string | undefined
        const direction = spokenDirection(phrase)
        const appearance = spokenAppearance(phrase)
        const named = namedAnatomy(phrase, scene.specimenId) ?? target.anatomy_type_id
        const constrained = !!(named || direction || appearance.color || appearance.shape || target.direction || target.color || target.shape)
        const focus = this.focus(scene, reference ?? "inspection")
        const explicit = !this.strict && target.instance_id ? scene.instances.find(item => item.id === target.instance_id) : undefined
        if (!constrained && (focus || explicit)) return this.executeInspection((explicit ?? focus)!.id, request)
        const representative = /\b(?:a|an|any|one of the)\s+[a-z]/i.test(phrase) && !!named && !direction && !target.direction
            && !appearance.color && !appearance.shape && !target.color && !target.shape
        if (constrained && !representative && !direction && !target.direction && named && focus?.typeId === named
            && !appearance.color && !appearance.shape && !target.color && !target.shape) {
            return this.executeInspection(focus.id, request)
        }
        const eligible = scene.instances.filter(item => item.extractable
            && (guided || (request.operation === "extract" ? item.attached : item.extractedRoot)))
        if (!eligible.length || (named && !eligible.some(item => item.typeId === named))) {
            return invalid("inspection_unavailable", "The requested structure is unavailable for this inspection operation.")
        }
        const ranked = this.highlight(scene, { ...target, intent: "propose" }, phrase, true,
            new Set(eligible.map(item => item.id)))
        if (!ranked.ok) return ranked
        const id = ranked.instanceId as string
        const instance = scene.instances.find(item => item.id === id)
        if (!instance?.extractable) return invalid("inspection_unavailable", "This structure cannot be detached for inspection.")
        if ((!guided && request.operation !== "extract") && !instance.extractedRoot) {
            return invalid("extraction_required", "Detach the assembly before rotating or resizing it independently.")
        }
        const candidates = ranked.candidateIds as string[]
        if (!representative && (ranked.ambiguous || (!direction && !target.direction && candidates.length > 1))) {
            const result = this.apply(id, true, false)
            if (result.ok) this.pendingInspection = { id, request }
            return { ...result, confirmationRequired: true, instanceId: id, status: "confirmation_pending" }
        }
        return this.executeInspection(id, request)
    }

    private executeInspection(id: string, request: InspectionRequest): ToolResult {
        this.walkthrough.stop()
        const result = this.workspace.inspect(id, request)
        if (!result.ok) return invalid(result.code ?? "inspection_unavailable", result.reason ?? "Inspection is unavailable.")
        this.memory.confirmedId = id
        this.lastActionTarget = id
        const requestedScale = request.magnification ?? (request.operation === "guided_inspection" ? 1.7 : null)
        return { ok: true, ...this.workspace.automaticInspection, instanceId: id, attachment: "extracted",
            ...(request.scaleMode === "relative" ? { requestedScaleFactor: requestedScale } : { requestedMagnification: requestedScale }) }
    }

    private focus(scene: SceneContext, reference: string): Instance | undefined {
        if (this.walkthrough.active && reference === "inspection") {
            const id = this.workspace.walkthroughHighlightIds[0]
            return scene.instances.find(item => item.id === id)
        }
        const state = this.workspace.interaction
        const selected = scene.selectedInstanceId
        const previous = this.memory.confirmedId ?? state.recentIds.find(id => !this.memory.rejected.has(id))
        const ids = reference === "selection" ? [selected] : reference === "recent_extraction" ? [state.lastExtractedId]
            : reference === "previous" ? [previous, selected] : reference === "hovered" ? [scene.hoveredInstanceId]
            : [selected, state.lastManipulatedId, previous, scene.highlightedInstanceId]
        return ids.flatMap(id => scene.instances.filter(item => item.id === id && item.id !== scene.pendingInstanceId))[0]
    }

    private extractedAction(name: string, scene: SceneContext, args: Args, utterance: string): ToolResult {
        if (!matchesKeys(args, ["instance_id", "anatomy_type_id", "reference", "explicit_request", "scope"])
            || (args.reference && !references.includes(args.reference as string))) {
            return invalid("invalid_arguments", "Use an extracted instance or a supported reference.")
        }
        if (args.explicit_request !== "yes" || ((this.strict || !!utterance) && actionIndex(name, utterance) < 0)) return this.intentRequired()
        if (args.scope !== undefined) {
            if (name !== "restore_instance" || args.scope !== "all_extracted" || args.instance_id || args.reference || args.anatomy_type_id) {
                return invalid("invalid_arguments", "Use all_extracted without an individual target.")
            }
            if (!/\b(?:everything|them all|all of them|all (?:the )?(?:detached |extracted )?(?:organelle|part|structure|anatomy|mitochondri|chloroplast)\w*)\b/i.test(utterance)) {
                return this.intentRequired()
            }
            if (this.restoreBatch || scene.pendingInstanceId) return invalid("restore_unavailable", "Finish the pending action first.")
            const ids = scene.instances.filter(item => item.extractedRoot).map(item => item.id)
            const first = ids.shift()
            if (!first || !this.workspace.restore(first, true, "ai")) {
                return invalid("restore_unavailable", "No detached assembly could be returned.")
            }
            this.restoreBatch = { first, active: first, remaining: ids, completed: [] }
            return { ok: true, instanceId: first, status: "restoration_started", restoreCount: ids.length + 1 }
        }
        const named = namedAnatomy(utterance, scene.specimenId) ?? args.anatomy_type_id as string | undefined
        if (scene.pendingInstanceId && !namedAnatomy(utterance, scene.specimenId) && (this.strict || !args.instance_id)) {
            return invalid("confirmation_pending", "Resolve the pending candidate before acting on an indirect reference.")
        }
        if (named && !scene.instances.some(item => item.typeId === named)) return invalid("unknown_type", "The anatomy type is unavailable.")
        const specified = scene.instances.find(item => item.id === args.instance_id)
        if (args.instance_id && !specified?.extractedRoot) return invalid("extracted_target_required", "Choose an extracted assembly.")
        const candidates = scene.instances.filter(item => item.extractedRoot && (!named || item.typeId === named))
        const reference = contextualReference(utterance) ?? args.reference as string | undefined
        const current = this.focus(scene, reference ?? "inspection")
        const recent = this.focus(scene, "recent_extraction")
        const id = [reference && current?.id, !this.strict && specified?.id, current?.id,
            reference === "recent_extraction" && recent?.id]
            .find(id => candidates.some(item => item.id === id)) ?? (candidates.length === 1 ? candidates[0].id : null)
        if (!id) return invalid(candidates.length > 1 ? "ambiguous_target" : "extracted_target_required",
            candidates.length > 1 ? "Ask which detached assembly the learner means." : "The requested assembly is not detached.")
        if (name === "locate_instance") {
            if (!this.workspace.locate(id, "ai")) return invalid("locator_unavailable", "The locator could not start.")
            this.lastActionTarget = id
            return { ok: true, instanceId: id, status: "locator_active" }
        }
        if (!this.workspace.restore(id, true, "ai")) return invalid("restore_unavailable", "Restoration could not start.")
        this.lastActionTarget = id
        return { ok: true, instanceId: id, status: "restoration_started" }
    }

    private info(scene: SceneContext, args: Args, utterance: string, afterLocate: boolean): ToolResult {
        if (!matchesKeys(args, ["anatomy_type_id", "instance_id", "topic", "reference", "show_card"])
            || [args.anatomy_type_id, args.instance_id, args.reference].filter(Boolean).length > 1
            || (args.reference && !references.includes(args.reference as string))
            || (args.show_card && args.show_card !== "yes")
            || (args.topic && args.topic !== "atp" && args.topic !== "cristae")) {
            return invalid("invalid_arguments", "Give one anatomy_type_id or instance_id and an optional supported topic.")
        }
        const explicit = scene.instances.find(item => item.id === args.instance_id)
        if (args.instance_id && !explicit) return invalid("unknown_anatomy", "This anatomical instance is unavailable.")
        const named = namedAnatomy(utterance, scene.specimenId)
        const context = contextualReference(utterance)
        const ref = context ?? args.reference as string | undefined ?? "inspection"
        const actionTarget = afterLocate && ref === "inspection"
            ? scene.instances.find(item => item.id === this.lastActionTarget) : undefined
        if (afterLocate && context === "inspection" && !named && !actionTarget) {
            return invalid("reference_unavailable", "Resolve the Locate target before explaining it.")
        }
        const focus = actionTarget ?? this.focus(scene, ref)
        if (refersToAmbiguousObject(utterance) && !named && !context && scene.pendingInstanceId === null) {
            return invalid("reference_confirmation_required", "Propose a matching target before explaining.")
        }
        const instance = named ? (explicit?.typeId === named ? explicit : focus?.typeId === named ? focus : undefined)
            : context ? focus : explicit ?? (args.anatomy_type_id ? undefined : focus)
        const typeId = named ?? instance?.typeId ?? (context ? undefined : args.anatomy_type_id as string | undefined)
            ?? (ref === "inspection" ? this.walkthrough.currentType : undefined)
        if (!typeId) return invalid("unknown_anatomy", "There is no current anatomical target to explain.")
        const entry = scene.instances.some(item => item.typeId === typeId) ? knowledgeFor(typeId, scene.specimenId) : undefined
        if (!entry) return invalid("unknown_anatomy", "This anatomical target is unavailable.")
        const pending = scene.instances.find(item => item.id === scene.pendingInstanceId)
        if (pending) {
            if (named && named !== pending.typeId && !scene.manipulation) {
                this.workspace.clearProposal()
                this.memory.rejected.clear()
            } else if (pending.typeId === typeId || context) {
                return invalid("confirmation_pending", "Wait for the learner to confirm the proposed target.")
            }
        }
        if (args.topic && typeId !== "mitochondrion") {
            return invalid("unsupported_topic", "This topic is available for the mitochondrion.")
        }
        if (args.show_card === "yes" && instance && !this.workspace.select(instance.id, "confirmed").ok) {
            return invalid("card_unavailable", "The information card could not open.")
        }
        if (instance) this.memory.confirmedId = instance.id
        this.memory.rememberTopic(typeId, args.topic as string | undefined ?? null)
        return {
            ok: true, anatomyTypeId: typeId, instanceId: instance?.id ?? null, ...entry,
            attachment: instance ? instance.attached ? "attached" : "extracted" : null,
            extractedAssembly: instance?.extractedRoot ?? false, logicalParent: instance?.parentId ?? null,
            separatelyInteractable: instance?.selectable ?? null,
            topicFact: args.topic ? mitochondrialTerms[args.topic as keyof typeof mitochondrialTerms] : null,
            visualization: typeId === "mitochondrion"
                ? "Color is illustrative. Cristae are not independently selectable."
                : "Color is illustrative.",
        }
    }

    private highlight(scene: SceneContext, args: Args, utterance: string, resolveOnly = false, eligible?: ReadonlySet<string>): ToolResult {
        const allowed = [...Object.keys(targetProperties), "intent"]
        const intent = args.intent as string
        if (!matchesKeys(args, allowed) || !intentions.includes(intent)
            || (args.relation && ((!resolveOnly && intent !== "correct") || !relations.includes(args.relation as string)))
            || (args.direction && !directions.includes(args.direction as string))
            || (args.reference && !references.includes(args.reference as string))
            || (args.shape && !shapes.includes(args.shape as string))
            || (args.space && !["view", "world"].includes(args.space as string))
            || (args.attachment && !["attached", "extracted"].includes(args.attachment as string))) {
            return invalid("invalid_arguments", "Use a supported intent and target description.")
        }
        const known = scene.instances.find(instance => instance.id === args.instance_id)
        if (args.instance_id && !known?.selectable) return invalid("invalid_target", "The instance cannot be highlighted.")
        if (args.anatomy_type_id && !scene.instances.some(item => item.typeId === args.anatomy_type_id)) {
            return invalid("unknown_type", "The anatomy type is unavailable.")
        }
        if (intent === "confirm") {
            if (!scene.pendingInstanceId || (known && known.id !== scene.pendingInstanceId)
                || args.anatomy_type_id || args.color || args.direction) {
                return invalid("confirmation_mismatch", "Confirm the current proposed instance.")
            }
            if (this.strict && confirmationReply(utterance) !== "accept") return this.intentRequired()
            return this.apply(scene.pendingInstanceId, false, true)
        }

        const corroborated = spokenDirection(utterance)
        const described = spokenAppearance(utterance)
        const spokenType = namedAnatomy(utterance, scene.specimenId)
        const reference = contextualReference(utterance) ?? args.reference as string | undefined
        const correction = intent === "correct"
        const response = confirmationReply(utterance)
        if (this.strict && !resolveOnly) {
            if (correction ? response !== "reject" && !corroborated?.relative
                : actionIndex("highlight_instance", utterance) < 0 && !refersToAmbiguousObject(utterance)
                    && !(intent === "propose" && !!corroborated)) return this.intentRequired()
            if (scene.pendingInstanceId && !correction && response !== null) return this.intentRequired()
        }
        const relation = args.relation === "nearer" ? "nearest" : args.relation === "farther" ? "farthest" : args.relation
        const direction = corroborated?.direction ?? (args.direction ?? relation) as string | undefined
        const recentId = this.workspace.interaction.recentIds[0] ?? this.memory.confirmedId
        const relative = correction || !!corroborated?.relative || !!args.relation || /\bother one\b/i.test(utterance)
        const anchorId = relative ? scene.pendingInstanceId ?? recentId ?? scene.selectedInstanceId : null
        const anchor = scene.instances.find(instance => instance.id === anchorId)
        const color = (described.color ?? args.color as string | undefined)?.toLowerCase().trim()
        const shape = described.shape ?? args.shape as string | undefined
        const constrained = !!(direction || color || shape || spokenType || args.anatomy_type_id)
        const focus = reference ? this.focus(scene, reference) : undefined
        const explicit = direction || (this.strict && constrained) ? undefined
            : reference && focus ? focus : known

        if ((relative && !anchor)
            || (!constrained && !explicit && !anchor && !known && !refersToAmbiguousObject(utterance))) {
            return invalid("target_required", "Give an instance, anatomy type, color, direction, or current selection.")
        }
        const type = spokenType ?? args.anatomy_type_id ?? (!color && !shape && !explicit ? anchor?.typeId ?? known?.typeId : undefined)
        const attachment = args.attachment ?? (/\b(?:detached|extracted)\b/i.test(utterance) ? "extracted" : undefined)
        const worldSpace = args.space === "world" && (!this.strict || /\bworld\b/i.test(utterance))
        const candidates = scene.instances.filter(item => item.selectable && (!eligible || eligible.has(item.id))
            && (!explicit || item.id === explicit.id)
            && (!type || item.typeId === type)
            && (!color || colorAliases(item).some(alias => alias.toLowerCase().includes(color)))
            && (!shape || shapeWords[shape]?.test(knowledgeFor(item.typeId, scene.specimenId)?.shape.toLowerCase() ?? ""))
            && (!attachment || item.attached === (attachment === "attached"))
            && (intent === "show" && !relative || !this.memory.rejected.has(item.id))
            && (!anchor || item.id !== anchor.id)
            && (!!explicit || worldSpace || item.intersectsFrame))
        const ranked = rankAnatomy(candidates, { direction, relative: anchor, worldSpace })
        const first = ranked[0]
        if (!first) {
            if (anchor && !resolveOnly) {
                this.memory.rejected.add(anchor.id)
                this.workspace.clearProposal()
            }
            return invalid("no_candidate", "No valid target matches the current view and request.")
        }
        const close = ranked[1] && direction && Math.abs(ranked[1].score - first.score)
            < (direction === "nearest" || direction === "farthest" || worldSpace ? 0.75 : 0.012)
        const ambiguous = !!close || (!direction && ranked.length > 1 && refersToAmbiguousObject(utterance))
        if (resolveOnly) return {
            ok: true, instanceId: first.instance.id, anatomyTypeId: first.instance.typeId,
            attachment: first.instance.attached ? "attached" : "extracted", ambiguous,
            candidateIds: ranked.slice(0, 4).map(entry => entry.instance.id),
        }
        const pending = intent !== "show" || ambiguous
        const result = this.apply(first.instance.id, pending, !pending)
        if (result.ok && anchor && correction) this.memory.rejected.add(anchor.id)
        return { ...result, confirmationRequired: pending, direction: direction ?? null, confirmation: this.conversation }
    }

    private apply(id: string, pending: boolean, resetRejected: boolean): ToolResult {
        const result = pending ? this.workspace.propose(id) : this.workspace.select(id, "confirmed")
        if (result.ok && !pending) this.memory.confirmedId = id
        if (result.ok && resetRejected) this.memory.rejected.clear()
        return result
    }
}
