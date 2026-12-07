import { AudioProcessor } from "RemoteServiceGateway.lspkg/Helpers/AudioProcessor"
import { DynamicAudioOutput } from "RemoteServiceGateway.lspkg/Helpers/DynamicAudioOutput"
import { SpecimenWorkspace } from "../SpecimenWorkspace"
import { VoiceSubtitles } from "./VoiceSubtitles"
import { DeveloperTextResult, GeminiVoice, voiceTrace } from "./GeminiVoice"
import { VoiceMicrophone } from "./VoiceMicrophone"
import { createVoicePanel } from "./VoicePanel"
import type { VoiceState } from "./VoiceSession"

const probeDurationSeconds = 12
@component
export class VoiceCompanion extends BaseScriptComponent {
    @input microphoneTrack: AudioTrackAsset
    @input speaker: DynamicAudioOutput
    @input workspace: SpecimenWorkspace
    @input @allowUndefined holoMaterial: Material
    @input enableMicrophoneDiagnostics: boolean = false

    private panel: ReturnType<typeof createVoicePanel> | null = null
    private captions: VoiceSubtitles | null = null
    private microphone: VoiceMicrophone | null = null
    private voice: GeminiVoice | null = null
    private removeSpecimenListener: (() => void) | null = null
    private probe: { startedAt: number, chunks: number, processor: AudioProcessor } | null = null

    onAwake(): void {
        this.createEvent("OnStartEvent").bind(() => {
            this.removeSpecimenListener = this.workspace.onSpecimenChanged.add(() => {
                this.stopProbe("specimen_changed")
                this.voice?.specimenChanged()
                this.captions?.clear()
            })
            this.panel = createVoicePanel(this.sceneObject, () => this.toggleProbe(), () => this.toggleVoice(),
                this.holoMaterial, global.deviceInfoSystem.isEditor() && this.enableMicrophoneDiagnostics,
                action => this.voice?.controlWalkthrough(action))
            this.captions = new VoiceSubtitles(this.sceneObject, this.workspace.camera, this.holoMaterial)
            this.presentVoiceState("idle")
        })
        this.createEvent("UpdateEvent").bind(() => {
            this.updateProbe()
            this.voice?.update()
            this.panel?.renderWalkthrough(this.voice?.walkthroughStatus)
            const now = getTime()
            this.panel?.update(now)
        })
        this.createEvent("LateUpdateEvent").bind(() => this.captions?.update(getTime()))
        this.createEvent("OnDisableEvent").bind(() => this.stop("disabled"))
        this.createEvent("OnPauseEvent").bind(() => this.stop("paused"))
        this.createEvent("OnDestroyEvent").bind(() => {
            this.removeSpecimenListener?.()
            this.stop("destroyed")
        })
    }

    private toggleVoice(): void {
        if (this.probe) return
        if (this.voice?.active) {
            this.voice.stop()
            this.captions?.clear()
            return
        }
        try {
            this.ensureVoice().start()
        } catch {
            this.presentVoiceState("unavailable", "Voice unavailable")
            voiceTrace("voice_controller_unavailable")
        }
    }

    runDeveloperTextCheck(prompts: readonly string[], waitForFiniteInspection = false): Promise<DeveloperTextResult> {
        if (this.probe) return Promise.resolve({ reason: "mic_check_active", turns: [], highlightedInstanceId: null })
        return this.ensureVoice().runDeveloperTextCheck(prompts, waitForFiniteInspection)
    }

    get subtitles(): VoiceSubtitles | null { return this.captions }

    get voiceControlLabel(): string | undefined { return this.panel?.controlLabel }
    get walkthroughStatus() { return this.voice?.walkthroughStatus }

    private presentVoiceState(state: VoiceState, detail?: string): void {
        const needsToken = state === "unavailable" && detail === "Set Google token"
        const message = needsToken ? "Set token"
            : this.enableMicrophoneDiagnostics && global.deviceInfoSystem.isEditor() ? detail : undefined
        this.panel?.render(state, message, this.microphone?.diagnostics().active ?? false)
        this.captions?.setSpeaking(state === "speaking", getTime())
        voiceTrace("voice_ui_state", {
            state, control: this.panel?.controlLabel ?? null,
        })
    }

    private ensureVoice(): GeminiVoice {
        this.microphone ??= new VoiceMicrophone(this.microphoneTrack)
        this.voice ??= new GeminiVoice(this.workspace, this.microphone, this.speaker,
            (state, detail) => this.presentVoiceState(state, detail),
            message => this.captions?.receive(message, getTime()))
        return this.voice
    }

    private stop(reason: string): void {
        this.stopProbe(reason)
        this.voice?.stop(reason)
        this.captions?.clear()
    }

    private toggleProbe(): void {
        if (!global.deviceInfoSystem.isEditor() || !this.enableMicrophoneDiagnostics || this.voice?.active) return
        if (this.probe) {
            this.stopProbe("user_stop")
            return
        }
        try {
            this.microphone ??= new VoiceMicrophone(this.microphoneTrack)
            this.microphone.start()
            const processor = new AudioProcessor(80)
            const probe = { startedAt: getTime(), chunks: 0, processor }
            processor.onAudioChunkReady.add(() => { probe.chunks++ })
            this.probe = probe
            this.panel?.render("listening", "Mic listening", true, true)
            voiceTrace("mic_probe_started", this.microphone.diagnostics())
        } catch {
            this.panel?.render("unavailable", "Mic unavailable", false)
            voiceTrace("mic_probe_unavailable")
        }
    }

    private updateProbe(): void {
        if (!this.probe || !this.microphone) return
        if (getTime() - this.probe.startedAt >= probeDurationSeconds) {
            this.stopProbe("time_limit")
            return
        }
        try {
            const frame = this.microphone.read()
            if (!frame) return
            this.probe.processor.processFrame(frame.samples)
            if (frame.signal && this.microphone.diagnostics().signalFrames === 1) {
                this.panel?.render("listening", "Mic signal found", true, true)
                voiceTrace("mic_probe_first_signal", this.microphone.diagnostics())
            }
        } catch {
            this.stopProbe("input_error")
        }
    }

    private stopProbe(reason: string): void {
        const probe = this.probe
        if (!probe || !this.microphone) return
        this.probe = null
        this.microphone.stop()
        const diagnostics = this.microphone.diagnostics()
        voiceTrace("mic_probe_stopped", {
            reason, elapsedMs: Math.round((getTime() - probe.startedAt) * 1000),
            ...diagnostics, encoding: "PCM16", encodedChunks: probe.chunks,
        })
        if (reason !== "destroyed" && reason !== "disabled") {
            this.panel?.render("idle", diagnostics.signalFrames > 0 ? "Mic check passed" : "No mic signal", false)
        }
    }

}
