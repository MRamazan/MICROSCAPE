export const microphoneRateHz = 16000

export interface MicrophoneFrame {
    readonly samples: Float32Array
    readonly rms: number
    readonly signal: boolean
}

export class VoiceMicrophone {
    private readonly provider: MicrophoneAudioProvider
    private buffer = new Float32Array(0)
    private active = false
    private updates = 0
    private frames = 0
    private signalFrames = 0
    private sampleCount = 0
    private smallestFrame = 0
    private largestFrame = 0
    private highestRms = 0
    private frameShape: { samples: number, y: number, z: number } | null = null

    constructor(track: AudioTrackAsset) {
        const provider = track.control
        if (!provider?.isOfType("Provider.MicrophoneAudioProvider")) {
            throw new Error("Voice input requires a Microphone Audio asset.")
        }
        this.provider = provider as MicrophoneAudioProvider
    }

    start(): void {
        if (this.active) return
        this.updates = 0
        this.frames = 0
        this.signalFrames = 0
        this.sampleCount = 0
        this.smallestFrame = 0
        this.largestFrame = 0
        this.highestRms = 0
        this.frameShape = null
        this.provider.sampleRate = microphoneRateHz
        this.provider.start()
        this.active = true
    }

    read(): MicrophoneFrame | null {
        if (!this.active) return null
        this.updates++
        const capacity = this.provider.maxFrameSize
        if (capacity < 1) return null
        if (this.buffer.length !== capacity) this.buffer = new Float32Array(capacity)
        const shape = this.provider.getAudioFrame(this.buffer)
        const count = Math.min(shape.x, this.buffer.length)
        if (count <= 0) return null
        this.frameShape = { samples: count, y: shape.y, z: shape.z }
        if (shape.y > 1) throw new Error("Unexpected multichannel microphone frame.")
        const samples = this.buffer.subarray(0, count)
        let energy = 0
        for (const sample of samples) energy += sample * sample
        const rms = Math.sqrt(energy / count)
        const signal = rms >= 0.006
        this.frames++
        if (signal) this.signalFrames++
        this.sampleCount += count
        this.smallestFrame = this.smallestFrame === 0 ? count : Math.min(count, this.smallestFrame)
        this.largestFrame = Math.max(count, this.largestFrame)
        this.highestRms = Math.max(rms, this.highestRms)
        return { samples, rms, signal }
    }

    stop(): void {
        if (!this.active) return
        this.active = false
        this.provider.stop()
        this.buffer = new Float32Array(0)
    }

    diagnostics() {
        return {
            active: this.active,
            rateHz: this.provider.sampleRate,
            updates: this.updates,
            frames: this.frames,
            signalFrames: this.signalFrames,
            sampleCount: this.sampleCount,
            frameShape: this.frameShape,
            minSamplesPerFrame: this.smallestFrame,
            maxSamplesPerFrame: this.largestFrame,
            peakRms: Math.round(this.highestRms * 10000) / 10000,
        }
    }
}
