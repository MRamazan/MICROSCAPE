import { AudioProcessor } from "RemoteServiceGateway.lspkg/Helpers/AudioProcessor"
import { DynamicAudioOutput } from "RemoteServiceGateway.lspkg/Helpers/DynamicAudioOutput"
import { appendTranscript, transcriptLimit } from "./VoiceTranscript"
import type { TranscriptMessage } from "./VoiceTranscript"
import { Gemini } from "RemoteServiceGateway.lspkg/HostedExternal/GoogleGenAI"
import type { GeminiTypes } from "RemoteServiceGateway.lspkg/HostedExternal/GoogleGenAITypes"
import { AvaliableApiTypes, RemoteServiceGatewayCredentials } from "RemoteServiceGateway.lspkg/RemoteServiceGatewayCredentials"
import type { SpecimenWorkspace } from "../SpecimenWorkspace"
import { microphoneRateHz, VoiceMicrophone } from "./VoiceMicrophone"
import { VoiceSession, VoiceState } from "./VoiceSession"
import { assistantInstructions, declarations, VoiceTools } from "./VoiceTools"
import type { ToolResult } from "./VoiceTools"
import { CompanionMemory } from "./CompanionMemory"
import { confirmationReply, orderedActionCalls } from "./VoiceReference"

export const gatewayModel = "models/gemini-live-2.5-flash"
const outputRateHz = 24000
const previewVoice = "Kore"
const connectDeadlineSeconds = 15
const sessionLimitSeconds = 180
const quietAfterSpeechSeconds = 0.5
const outputDrainSeconds = 0.22
const transcriptWaitSeconds = 1.25
const restoreDeadlineSeconds = 1.5

type GeminiSocket = ReturnType<typeof Gemini.liveConnect>
type FunctionCall = GeminiTypes.Common.FunctionCall
type FunctionResponse = GeminiTypes.Common.FunctionResponse
type GatewayMessage = GeminiTypes.Live.ServerMessage

export interface DeveloperTextResult {
    readonly reason: string
    readonly turns: readonly { audioChunks: number, outputText: boolean, explainsFolds: boolean }[]
    readonly highlightedInstanceId: string | null
}

interface DeveloperTextCheck {
    readonly prompts: readonly string[]
    readonly turns: Array<DeveloperTextResult["turns"][number]>
    readonly resolve: (result: DeveloperTextResult) => void
    readonly waitForFiniteInspection: boolean
    sentAt: number
}

function newTurn() {
    return {
        lastSignalAt: null as number | null,
        speechEndObserved: false,
        responseAt: null as number | null,
        playbackUntil: 0,
        audioChunks: 0,
        samples: 0,
        inputText: "",
        outputText: "",
        awaitingToolContinuation: false,
        firstToolQueuedAt: null as number | null,
        pendingAtResponse: null as string | null,
        completed: false,
        segmentToken: null as number | null,
        requestedAt: null as number | null,
        discardSegment: false,
    }
}

interface LiveRun {
    readonly id: number
    readonly start: number
    readonly tools: VoiceTools
    readonly textCheck: DeveloperTextCheck | null
    socket: GeminiSocket | null
    processor: AudioProcessor | null
    captureStartedAt: number | null
    sentChunks: number
    turnNumber: number
    turn: ReturnType<typeof newTurn>
    ready: boolean
    errorAt: number | null
    readonly pendingCalls: FunctionCall[]
    readonly readyResponses: FunctionResponse[]
    waitingRestore: { call: FunctionCall, id?: string, instanceId: string, deadline: number } | null
    readonly responses: Map<string, FunctionResponse>
    readonly cancelled: Set<string>
}

export function voiceTrace(event: string, attributes: object = {}): void {
    console.log("[MICROSCAPE Voice] " + JSON.stringify({ event, ...attributes }))
}

function closeCategory(code: number, reason: string): string {
    if (code === 1000) return "normal"
    if (code === 4401 || /unauthor|credentials?|token|401/.test(reason.toLowerCase())) return "authentication"
    if (code === 4403 || /permission|403/.test(reason.toLowerCase())) return "permission"
    if (/model|resource field/.test(reason.toLowerCase())) return "model_configuration"
    return "transport_or_protocol"
}

export class GeminiVoice {
    private readonly session = new VoiceSession()
    private readonly memory = new CompanionMemory()
    private run: LiveRun | null = null

    constructor(
        private readonly workspace: SpecimenWorkspace,
        private readonly microphone: VoiceMicrophone,
        private readonly speaker: DynamicAudioOutput,
        private readonly showState: (state: VoiceState, detail?: string) => void,
        private readonly showTranscript: (message: TranscriptMessage) => void,
    ) {}

    get active(): boolean { return this.run !== null }
    get walkthroughStatus() { return this.run?.tools.walkthrough.status }

    controlWalkthrough(action: string): void {
        const run = this.run
        if (!run || !run.tools.walkthrough.control(action)) return
        const turn = run.turn
        if (turn.segmentToken !== null) {
            this.speaker.interruptAudioOutput()
            this.markPartialReply(run)
            turn.discardSegment = true
            turn.awaitingToolContinuation = false
            turn.playbackUntil = getTime()
        } else if (!turn.responseAt && !turn.lastSignalAt && run.tools.walkthrough.segment) {
            this.beginWalkthroughTurn(run)
        }
    }

    start(): void {
        this.startRun(null)
    }

    runDeveloperTextCheck(prompts: readonly string[], waitForFiniteInspection = false): Promise<DeveloperTextResult> {
        if (this.active || !global.deviceInfoSystem.isEditor() || prompts.length === 0) {
            return Promise.resolve({ reason: "text_check_unavailable", turns: [], highlightedInstanceId: null })
        }
        return new Promise(resolve => this.startRun({ prompts, turns: [], resolve, waitForFiniteInspection, sentAt: 0 }))
    }

    private startRun(textCheck: DeveloperTextCheck | null): void {
        const id = this.session.begin()
        if (id === null) return
        const run: LiveRun = {
            id, start: getTime(), tools: new VoiceTools(this.workspace, () => this.current(run),
                textCheck ? new CompanionMemory() : this.memory, true),
            textCheck,
            socket: null, processor: null, captureStartedAt: null, sentChunks: 0, turnNumber: 1, turn: newTurn(),
            ready: false, errorAt: null, pendingCalls: [], readyResponses: [], waitingRestore: null,
            responses: new Map(), cancelled: new Set(),
        }
        this.run = run
        this.showState("connecting")
        const token = RemoteServiceGatewayCredentials.getApiToken(AvaliableApiTypes.Google)
        if (!token || token.startsWith("[INSERT")) {
            this.finish(run, "google_token_missing", "Set Google token")
            return
        }
        if (!global.deviceInfoSystem.isInternetAvailable()) {
            this.finish(run, "internet_unavailable", "Internet unavailable")
            return
        }

        this.mark(run, "session_started", {
            mode: textCheck ? "developer_text" : "microphone",
            model: gatewayModel, inputRateHz: textCheck ? null : microphoneRateHz, outputRateHz, voice: previewVoice,
        })
        try {
            this.speaker.initialize(outputRateHz)
            const socket = Gemini.liveConnect()
            run.socket = socket
            socket.onOpen.add(() => this.onOpen(run))
            socket.onMessage.add(message => this.receive(run, message))
            socket.onError.add(() => {
                if (!this.current(run)) return
                this.mark(run, "socket_error")
                run.errorAt = getTime()
            })
            socket.onClose.add(event => {
                const code = typeof event.code === "number" ? event.code : 0
                const category = closeCategory(code, typeof event.reason === "string" ? event.reason : "")
                this.mark(run, "socket_closed", { code, category })
                if (this.current(run)) this.finish(run, "gateway_" + category, "Voice unavailable", false)
            })
        } catch {
            this.finish(run, "transport_initialization_failed", "Voice unavailable")
        }
    }

    update(): void {
        const run = this.run
        if (!run) return
        const now = getTime()
        if (now - run.start >= sessionLimitSeconds) {
            this.finish(run, "session_limit")
            return
        }
        if ((run.errorAt !== null && now - run.errorAt > 0.8)
            || (!run.ready && now - run.start > connectDeadlineSeconds)) {
            this.finish(run, run.errorAt !== null ? "socket_error" : "setup_timeout", "Connection unavailable")
            return
        }
        if (!run.ready) return
        const walkthrough = run.tools.walkthrough
        if (walkthrough.active && !walkthrough.valid) this.controlWalkthrough("stop")

        this.dispatchCalls(run)
        if (!this.current(run)) return
        if (run.turn.completed) {
            if (now < run.turn.playbackUntil + outputDrainSeconds) return
            const operation = this.workspace.automaticInspection?.operation
            if (run.textCheck?.waitForFiniteInspection && this.workspace.rotatingInspectionId
                && (operation === "guided_inspection" || operation === "rotate_once")) return
            this.mark(run, "playback_drain_estimate", { audioSamples: run.turn.samples })
            if (run.turn.segmentToken !== null && !run.turn.discardSegment) {
                if (!run.turn.samples) walkthrough.control("pause")
                else walkthrough.playbackDrained(run.turn.segmentToken)
            }
            run.tools.rememberTurn(run.turn.inputText, run.turn.outputText)
            run.turn = newTurn()
            run.turnNumber++
            this.beginTurn(run)
            return
        }
        if (run.turn.segmentToken !== null) {
            if (run.turn.requestedAt !== null && now - run.turn.requestedAt > 35) {
                this.finish(run, "walkthrough_segment_timeout", "Walkthrough interrupted")
            }
            return
        }
        if (run.textCheck) {
            if (getTime() - run.textCheck.sentAt > 22) {
                const reason = run.turn.awaitingToolContinuation ? "tool_audio_timeout" : "text_reply_timeout"
                this.finish(run, reason, "Text check failed")
            }
            return
        }
        if (this.session.state === "speaking") {
            if (run.turn.responseAt !== null && now - run.turn.responseAt > 40) {
                this.finish(run, "response_timeout", "Voice unavailable")
            }
            return
        }

        try {
            const frame = this.microphone.read()
            if (frame) {
                if (frame.signal) run.turn.lastSignalAt = now
                run.processor?.processFrame(frame.samples)
            }
            const lastSignal = run.turn.lastSignalAt
            if (lastSignal !== null && now - lastSignal >= quietAfterSpeechSeconds) {
                this.recordSpeechEnd(run)
                this.nextState(run, "processing")
                if (now - lastSignal >= 20) this.finish(run, "response_timeout", "Voice unavailable")
            }
            if (run.captureStartedAt !== null && now - run.captureStartedAt > 5
                && this.microphone.diagnostics().frames === 0) {
                this.finish(run, "no_microphone_frames", "No mic frames")
            }
        } catch {
            this.finish(run, "microphone_read_failed", "Mic unavailable")
        }
    }

    stop(reason = "user_stop"): void {
        if (this.run) this.finish(this.run, reason)
    }

    specimenChanged(): void {
        this.stop("specimen_changed")
        this.memory.clearSpecimenContext()
    }

    private current(run: LiveRun): boolean {
        return this.run === run && this.session.isCurrent(run.id)
    }

    private onOpen(run: LiveRun): void {
        if (!this.current(run)) return
        this.mark(run, "socket_open")
        const state = run.tools.execute("get_scene_context", { detail: "summary" })
        const context = state.ok ? JSON.stringify({
            specimenId: state.specimenId, specimenName: state.specimenName, classification: state.specimenClassification,
            inspection: state.inspectionInstanceId, selection: state.selectedInstanceId,
            recentExtraction: state.lastExtractedInstanceId, detached: state.extractedInstanceIds,
            confirmation: state.confirmation, recentTopics: state.recentTopics,
        }) : ""
        const setup: GeminiTypes.Live.Setup = {
            setup: {
                model: gatewayModel,
                generation_config: {
                    responseModalities: ["AUDIO"],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: previewVoice } } },
                },
                system_instruction: { parts: [{ text: assistantInstructions + (context
                    ? " The app reports this active virtual specimen and workspace state: " + context : "") }] },
                tools: [{ function_declarations: declarations }],
                input_audio_transcription: {},
                output_audio_transcription: {},
            },
        }
        if (this.send(run, setup)) this.mark(run, "setup_sent", { toolCount: declarations.length })
    }

    private receive(run: LiveRun, message: GatewayMessage): void {
        if (!this.current(run)) return
        if (message.setupComplete && !run.ready) {
            run.ready = true
            this.mark(run, "setup_accepted")
            this.beginTurn(run)
        }
        if (!run.ready || !this.current(run)) return

        if (message.toolCallCancellation) {
            for (const id of (message.toolCallCancellation.ids ?? []).slice(0, 16)) {
                if (typeof id === "string" && run.cancelled.size < 80) run.cancelled.add(id)
            }
            this.mark(run, "tool_calls_cancelled")
        }
        if (message.toolCall?.functionCalls) {
            this.recordResponseStart(run)
            run.turn.firstToolQueuedAt ??= getTime()
            for (const call of message.toolCall.functionCalls) {
                if (run.pendingCalls.length < 12) run.pendingCalls.push(call)
            }
        }
        if (message.goAway) {
            this.finish(run, "gateway_session_limit", "Voice session ended")
            return
        }

        const content = message.serverContent as GeminiTypes.Live.ServerContentEvent["serverContent"] | undefined
        if (!content) return
        if (content.interrupted) {
            this.mark(run, "provider_interrupted")
            this.speaker.interruptAudioOutput()
            this.markPartialReply(run)
            run.pendingCalls.length = 0
            run.readyResponses.length = 0
            run.waitingRestore = null
            if (run.turn.segmentToken !== null && run.tools.walkthrough.active) run.tools.walkthrough.control("pause")
            if (run.textCheck) {
                this.finish(run, "text_reply_interrupted", "Text check interrupted")
                return
            }
            run.turn = newTurn()
            run.turnNumber++
            this.beginTurn(run)
            return
        }
        const { turn } = run
        if (content.inputTranscription?.text) {
            if (!turn.inputText) this.mark(run, "input_transcription_received")
            turn.inputText = appendTranscript(turn.inputText, content.inputTranscription.text)
            if (!run.textCheck) {
                this.showTranscript({ session: run.id, turn: run.turnNumber, role: "learner", text: turn.inputText })
            }
        }
        if (content.outputTranscription?.text && !turn.discardSegment) {
            this.recordResponseStart(run)
            if (!turn.outputText) this.mark(run, "output_transcription_received")
            turn.outputText = appendTranscript(turn.outputText, content.outputTranscription.text)
        }
        for (const part of content.modelTurn?.parts ?? []) {
            if (part.inlineData?.mimeType?.startsWith("audio/pcm")) {
                this.playChunk(run, part.inlineData)
            }
        }
        if (this.current(run) && (content.outputTranscription?.text || content.modelTurn?.parts?.length)) this.publishReply(run)
        if (content.turnComplete && this.current(run) && !turn.completed) {
            this.dispatchCalls(run)
            if (!this.current(run)) return
            if (run.pendingCalls.length || run.waitingRestore) return
            if (turn.awaitingToolContinuation) {
                this.mark(run, "tool_phase_ended_waiting_for_audio")
                return
            }
            if (turn.pendingAtResponse && turn.pendingAtResponse === this.workspace.interaction.pendingId
                && ["cancel", "reject"].includes(confirmationReply(turn.inputText) ?? "")) {
                run.tools.execute("cancel_confirmation", {}, turn.inputText)
            }
            this.mark(run, "turn_complete", {
                inputTranscription: !!turn.inputText, outputTranscription: !!turn.outputText,
                outputTranscriptWords: turn.outputText.match(/\S+/g)?.length ?? 0,
                outputTranscriptAtLimit: turn.outputText.length === transcriptLimit,
                outputChunks: turn.audioChunks, audioMs: Math.round(turn.samples / outputRateHz * 1000),
                rememberedTurns: Math.min(4, run.tools.turnCount + Number(!!turn.inputText || !!turn.outputText)),
            })
            run.textCheck?.turns.push({
                audioChunks: turn.audioChunks, outputText: !!turn.outputText,
                explainsFolds: /cristae|surface area/i.test(turn.outputText),
            })
            turn.completed = true
            this.publishReply(run)
        }
    }

    private beginTurn(run: LiveRun): void {
        run.tools.beginTurn()
        if (this.beginWalkthroughTurn(run)) return
        const check = run.textCheck
        if (!check) {
            this.beginCapture(run)
            return
        }
        const next = check.prompts[run.turnNumber - 1]
        if (!next) {
            this.finish(run, "developer_text_complete")
            return
        }
        this.nextState(run, "listening")
        this.nextState(run, "processing")
        check.sentAt = getTime()
        if (this.send(run, {
            client_content: { turns: [{ role: "user", parts: [{ text: next }] }], turn_complete: true },
        })) {
            this.mark(run, "developer_text_sent")
        }
    }

    private beginWalkthroughTurn(run: LiveRun): boolean {
        const segment = run.tools.walkthrough.segment
        if (!segment || run.tools.walkthrough.status.phase !== "preparing") return false
        this.microphone.stop()
        run.processor = null
        run.captureStartedAt = null
        run.turn.segmentToken = segment.token
        run.turn.requestedAt = getTime()
        this.nextState(run, "listening")
        this.nextState(run, "processing")
        return this.send(run, {
            client_content: { turns: [{ role: "user", parts: [{ text:
                "MICROSCAPE walkthrough segment for the confirmed active virtual specimen. Narrate only this teaching step in natural English. "
                    + JSON.stringify(segment),
            }] }], turn_complete: true },
        })
    }

    private beginCapture(run: LiveRun): void {
        if (!this.current(run)) return
        if (!run.processor) {
            try {
                this.microphone.start()
                const processor = new AudioProcessor(80)
                run.processor = processor
                run.captureStartedAt = getTime()
                processor.onAudioChunkReady.add(data => {
                    if (!this.current(run) || run.processor !== processor) return
                    const sent = this.send(run, { realtime_input: { media_chunks: [{ mime_type: "audio/pcm", data }] } })
                    if (sent && ++run.sentChunks === 1) {
                        this.mark(run, "first_audio_sent", { encoding: "PCM16", rateHz: microphoneRateHz, base64Characters: data.length })
                    }
                })
                this.mark(run, "capture_started", { rateHz: this.microphone.diagnostics().rateHz })
            } catch {
                this.finish(run, "microphone_start_failed", "Mic unavailable")
                return
            }
        }
        this.nextState(run, "listening")
    }

    private playChunk(run: LiveRun, blob: GeminiTypes.Common.Blob): void {
        if (!this.current(run) || typeof blob.data !== "string") return
        const rate = /(?:^|;)\s*rate=(\d+)/.exec(blob.mimeType)
        if (rate && Number(rate[1]) !== outputRateHz) {
            this.finish(run, "unsupported_output_rate", "Audio unavailable")
            return
        }
        try {
            const pcm = Base64.decode(blob.data)
            if (pcm.length === 0 || pcm.length % 2 !== 0) return
            this.recordResponseStart(run)
            const { turn } = run
            if (turn.discardSegment) return
            turn.awaitingToolContinuation = false
            const first = turn.audioChunks === 0
            if (first) {
                if (turn.segmentToken !== null && !run.tools.walkthrough.beginPlayback(turn.segmentToken)) return
                this.mark(run, "first_audio_received", {
                    bytes: pcm.length, rateHz: outputRateHz, channels: 1,
                    estimatedSpeechEndToAudioMs: turn.lastSignalAt === null ? null : Math.round((getTime() - turn.lastSignalAt) * 1000),
                })
                if (!run.textCheck) {
                    this.microphone.stop()
                    run.processor = null
                    run.captureStartedAt = null
                    this.mark(run, "capture_suspended_for_playback")
                }
            }
            this.speaker.addAudioFrame(pcm, 1)
            const samples = pcm.length / 2
            turn.playbackUntil = Math.max(getTime(), turn.playbackUntil) + samples / outputRateHz
            turn.audioChunks++
            turn.samples += samples
            if (first) {
                this.mark(run, "playback_queued")
                this.nextState(run, "speaking")
            }
        } catch {
            this.finish(run, "playback_failed", "Audio unavailable")
        }
    }

    private dispatchCalls(run: LiveRun): void {
        if (!this.current(run)) return
        const waiting = run.waitingRestore
        if (waiting) {
            const cancelled = !!waiting.id && run.cancelled.has(waiting.id)
            const finishedWaiting = cancelled || getTime() >= waiting.deadline
            if (finishedWaiting) run.tools.cancelRestoreBatch()
            const result = finishedWaiting ? null : run.tools.restorationResult(waiting.instanceId)
            if (!result && !finishedWaiting) return
            run.waitingRestore = null
            if (!cancelled) {
                this.queueResult(run, waiting.call, waiting.id, result ?? {
                    ok: false, code: "restore_timeout", reason: "The return is still running. Do not report success.",
                })
            }
        }
        if (!run.pendingCalls.length && !run.readyResponses.length) return
        if (!run.textCheck && !run.turn.inputText && run.turn.firstToolQueuedAt !== null
            && getTime() - run.turn.firstToolQueuedAt < transcriptWaitSeconds
            && run.pendingCalls.some(call => call.name !== "get_scene_context")) return
        const utterance = run.textCheck?.prompts[run.turnNumber - 1] ?? run.turn.inputText
        orderedActionCalls(run.pendingCalls, utterance)
        while (run.pendingCalls.length) {
            const call = run.pendingCalls.shift()
            if (!call || typeof call.name !== "string") continue
            const id = typeof call.id === "string" && call.id.length <= 128 ? call.id : undefined
            if (id && run.cancelled.has(id)) continue
            const cached = id ? run.responses.get(id) : undefined
            if (cached) {
                run.readyResponses.push(cached)
                continue
            }
            const name = declarations.some(tool => tool.name === call.name) ? call.name : "unsupported"
            this.mark(run, "tool_received", { name })
            let result: ToolResult
            try {
                result = run.turn.segmentToken !== null
                    ? { ok: false, code: "narration_read_only", reason: "Narrate the current segment without scene actions." }
                    : run.tools.execute(call.name, call.args, utterance)
                if (result.ok && call.name === "cellular_walkthrough" && result.segment && run.tools.walkthrough.segment) {
                    if (run.turn.audioChunks) {
                        run.tools.walkthrough.control("pause")
                        result = { ok: false, code: "resume_required", reason: "Ask the learner to resume to hear this step." }
                    } else {
                        run.turn.segmentToken = run.tools.walkthrough.segment.token
                        run.turn.requestedAt = getTime()
                        this.microphone.stop()
                        run.processor = null
                        run.captureStartedAt = null
                    }
                }
            } catch {
                result = { ok: false, code: "scene_action_failed", reason: "The scene could not complete the action." }
            }
            if (result.ok && result.status === "restoration_started" && typeof result.instanceId === "string") {
                this.mark(run, "restore_started", { instanceId: result.instanceId })
                const batchAllowance = typeof result.restoreCount === "number" ? result.restoreCount * 0.55 : 0
                run.waitingRestore = { call, id, instanceId: result.instanceId, deadline: getTime() + restoreDeadlineSeconds + batchAllowance }
                return
            }
            this.queueResult(run, call, id, result)
        }
        const responses = run.readyResponses.splice(0).filter(response => !response.id || !run.cancelled.has(response.id))
        if (responses.length && this.send(run, { tool_response: { function_responses: responses } })) {
            run.turn.awaitingToolContinuation = true
            this.mark(run, "tool_results_sent", { count: responses.length })
        }
    }

    private queueResult(run: LiveRun, call: FunctionCall, id: string | undefined, result: ToolResult): void {
        const name = declarations.some(tool => tool.name === call.name) ? call.name : "unsupported"
        this.mark(run, "tool_executed", {
            name, ok: result.ok, code: result.code ?? null,
            ...(result.ok ? {
                instanceId: result.instanceId ?? result.highlightedInstanceId,
                highlightedInstanceId: result.highlightedInstanceId, anatomyTypeId: result.anatomyTypeId,
                attachment: result.attachment, status: result.status, confirmationRequired: result.confirmationRequired,
            } : name === "cellular_walkthrough" ? { reason: result.reason } : {}),
        })
        const response: FunctionResponse = { name: call.name, ...(id ? { id } : {}), response: { result } }
        if (id && run.responses.size < 64) run.responses.set(id, response)
        run.readyResponses.push(response)
    }

    private send(run: LiveRun, message: GeminiTypes.Live.ClientMessage): boolean {
        if (!this.current(run) || !run.socket?.isConnected()) return false
        try {
            run.socket.send(message)
            return true
        } catch {
            this.finish(run, "socket_send_failed", "Connection unavailable")
            return false
        }
    }

    private nextState(run: LiveRun, state: "listening" | "processing" | "speaking"): void {
        if (this.session.state === state || !this.session.move(run.id, state)) return
        this.showState(state, run.textCheck ? "Text verification" : undefined)
        this.mark(run, "state_changed", { state })
    }

    private recordSpeechEnd(run: LiveRun): void {
        if (run.turn.speechEndObserved || run.turn.lastSignalAt === null) return
        run.turn.speechEndObserved = true
        this.mark(run, "speech_end_estimate", { lastSignalOffsetMs: Math.round((run.turn.lastSignalAt - run.start) * 1000) })
    }

    private recordResponseStart(run: LiveRun): void {
        if (run.turn.responseAt !== null) return
        run.turn.responseAt = getTime()
        run.turn.pendingAtResponse = this.workspace.interaction.pendingId
        this.recordSpeechEnd(run)
        this.mark(run, "provider_response_started")
        if (this.session.state === "listening") this.nextState(run, "processing")
    }

    private mark(run: LiveRun, event: string, extra: object = {}): void {
        voiceTrace(event, { session: run.id, turn: run.turnNumber, offsetMs: Math.round((getTime() - run.start) * 1000), ...extra })
    }

    private finish(run: LiveRun, reason: string, failure?: string, closeSocket = true): void {
        if (this.current(run) && run.turn.completed) run.tools.rememberTurn(run.turn.inputText, run.turn.outputText)
        if (!this.session.finish(run.id, !!failure)) return
        if (getTime() < run.turn.playbackUntil || !run.turn.completed) this.markPartialReply(run)
        this.run = null
        run.tools.walkthrough.stop()
        this.workspace.stopInspection()
        if (["user_stop", "destroyed", "disabled", "paused"].includes(reason)) this.workspace.clearProposal()
        run.processor = null
        run.pendingCalls.length = 0
        run.readyResponses.length = 0
        run.waitingRestore = null
        try { this.microphone.stop() } catch { this.mark(run, "microphone_stop_failed") }
        try { this.speaker.interruptAudioOutput() } catch { this.mark(run, "audio_stop_failed") }
        if (closeSocket && run.socket) {
            try {
                if (!run.textCheck && run.ready && run.socket.isConnected()) {
                    run.socket.send({ realtime_input: { audio_stream_end: true } })
                }
                run.socket.close()
                this.mark(run, "socket_close_requested")
            } catch { this.mark(run, "socket_close_failed") }
        }
        this.mark(run, "session_stopped", {
            reason, state: this.session.state, sentChunks: run.sentChunks,
            microphoneActive: this.microphone.diagnostics().active,
        })
        this.showState(this.session.state, failure ?? (run.textCheck ? "Text check ended" : undefined))
        run.textCheck?.resolve({
            reason, turns: run.textCheck.turns, highlightedInstanceId: this.workspace.getSceneContext()?.highlightedInstanceId ?? null,
        })
    }

    private markPartialReply(run: LiveRun): void {
        this.publishReply(run, true)
    }

    private publishReply(run: LiveRun, incomplete = false): void {
        const turn = run.turn
        if (!turn.outputText || !turn.samples || turn.discardSegment) return
        const duration = turn.samples / outputRateHz
        const played = Math.max(0, duration - Math.max(0, turn.playbackUntil - getTime()))
        this.showTranscript({ session: run.id, turn: run.turnNumber, role: "assistant", text: turn.outputText, incomplete,
            audio: { duration, queuedUntil: turn.playbackUntil, complete: turn.completed },
        })
        if (incomplete) this.mark(run, "caption_interrupted", { estimatedPlaybackMs: Math.round(played * 1000) })
    }
}
