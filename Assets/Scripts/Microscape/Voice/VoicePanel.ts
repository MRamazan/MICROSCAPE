import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button"
import { TextAlignment } from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import { addContentToElement } from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import { FlexItem } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import { FlexLayout } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import { FlexAlign, FlexDirection, FlexJustify } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import { CanvasController } from "UIKit.lspkg/Scripts/Utility/CanvasController"
import { createChildSceneObjectWithParentLayer as child } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import { holoControlPlate, palette } from "../Holographic"
import { communicationMeter, communicationSurface, instrumentTypography, linkStates } from "./CommunicationVisuals"
import type { VoiceState } from "./VoiceSession"
import { makeActionRow } from "../SpatialUI"
import type { CellularWalkthrough } from "./CellularWalkthrough"

export const voicePanelSize = { width: 17.1, height: 8.8 }
const { width: panelWidth, height: panelHeight } = voicePanelSize

function makeLayout(host: SceneObject, direction: FlexDirection, width: number, height: number, gap: number): FlexLayout {
    const layout = host.createComponent(FlexLayout.getTypeName()) as FlexLayout
    layout.direction = direction
    layout.width = width
    layout.height = height
    layout.justifyContent = FlexJustify.Center
    layout.alignItems = FlexAlign.Center
    layout.rowGap = gap
    layout.columnGap = gap
    return layout
}

function item(host: SceneObject, name: string, width: number, height: number): SceneObject {
    const object = child(name, host)
    const flex = object.createComponent(FlexItem.getTypeName()) as FlexItem
    flex.overrideWidth = width
    flex.overrideHeight = height
    flex.flexShrink = 0
    return object
}

function label(host: SceneObject, value: string, width: number, height: number, size: number, color: vec4) {
    const content = addContentToElement(host, {
        text: value, textAlignment: TextAlignment.Center, textSize: size, sizeOverride: new vec2(width, height),
    })
    content.useTextColorOverride = true
    content.textColorOverride = color
    instrumentTypography(content)
    return content
}

function action(host: SceneObject, width: number, height: number, text: string, click: () => void,
    diagnostic = false, material?: Material) {
    const control = host.createComponent(Button.getTypeName()) as Button
    if (material) holoControlPlate(host, material, width, height, palette.cyan, palette.glass, 1)
    control.setVariant({ theme: "System3", shape: "Rectangle", style: diagnostic || material ? "PrismGhost" : "Prism" })
    control.size = new vec3(width, height, 1)
    control.initialize()
    control.onTriggerUp.add(click)
    return { control, label: label(host, text, width - 0.7, height - 0.30, diagnostic ? 43 : 59, palette.ice) }
}

export function createVoicePanel(root: SceneObject, checkMicrophone: () => void, toggleVoice: () => void,
    material?: Material, enableDiagnostics = false, controlWalkthrough?: (action: string) => void) {
    new CanvasController(root).ensure(new vec2(panelWidth, panelHeight))
    const backing = child("Voice transmitter backing", root)
    communicationSurface(backing, "Voice transmitter", material, panelWidth, panelHeight, palette.cyan, 0.8)
    const front = child("Voice transmitter controls", root)
    front.getTransform().setLocalPosition(new vec3(0, 0, 0.48))
    const column = makeLayout(front, FlexDirection.Column, panelWidth, panelHeight, 0.42)
    const readout = item(front, "Voice readout", 16, 3.0)
    const row = makeLayout(readout, FlexDirection.Row, 16, 3.0, 0.25)
    const meter = communicationMeter(item(readout, "Voice link activity", 1.9, 2.65), material)
    const stateLabel = label(item(readout, "Voice state", 7.8, 3.0), "Idle", 7.8, 3.0, 50, palette.ice)
    const mic = label(item(readout, "Microphone state", 5.7, 3.0), "Mic off", 5.7, 3.0, 50, palette.ice)
    row.refreshChildren()

    const voice = action(item(front, "Voice session", 16, 3.65), 16, 3.65, "Start voice", toggleVoice, false, material)
    const probeHost = enableDiagnostics ? child("Microphone check", root) : null
    probeHost?.getTransform().setLocalPosition(new vec3(0, -5.8, 0.16))
    const probe = probeHost ? action(probeHost, 8.2, 2.3, "Check mic", checkMicrophone, true) : null
    column.refreshChildren()
    const tourHost = material && controlWalkthrough ? child("Guided Walkthrough", root) : null
    const tour = tourHost && material && controlWalkthrough ? (() => {
        tourHost.getTransform().setLocalPosition(new vec3(0, -8.5, 0.2))
        communicationSurface(tourHost, "Walkthrough surface", material, 25, 7.8, palette.violet, 0.65)
        const titleHost = child("Walkthrough step", tourHost)
        titleHost.getTransform().setLocalPosition(new vec3(0, 1.85, 0.7))
        const title = label(titleHost, "", 24, 3.1, 50, palette.ice)
        const rowHost = child("Walkthrough actions", tourHost)
        rowHost.getTransform().setLocalPosition(new vec3(0, -1.4, 0.7))
        let paused = false
        const controls = makeActionRow(rowHost, material, [
            { title: "Back", width: 4.65, run: () => controlWalkthrough("previous") },
            { title: "Pause", width: 6.35, run: () => controlWalkthrough(paused ? "resume" : "pause") },
            { title: "Next", width: 4.65, run: () => controlWalkthrough("next") },
            { title: "Stop", width: 4.75, run: () => controlWalkthrough("stop") },
        ])
        tourHost.enabled = false
        return (status?: CellularWalkthrough["status"]) => {
            const visible = !!status?.total
            if (tourHost.enabled !== visible) tourHost.enabled = visible
            if (!status || !visible) return
            const text = status.step + " / " + status.total + " · " + status.anatomy
            if (title.text !== text) title.text = text
            paused = status.phase === "paused"
            const buttonText = paused ? "Resume" : "Pause"
            if (controls[1].content.text !== buttonText) controls[1].content.text = buttonText
            const inactive = [status.step === 1, false, status.step === status.total, false]
            controls.forEach(({ button }, index) => { if (button.inactive !== inactive[index]) button.inactive = inactive[index] })
        }
    })() : null
    let state: VoiceState = "idle"
    let motionTime = 0

    return {
        renderWalkthrough: (status?: CellularWalkthrough["status"]) => tour?.(status),
        get controlLabel(): string { return voice.label.text },
        render(next: VoiceState, detail: string | undefined, microphoneActive: boolean, probeRunning = false): void {
            state = next
            const live = next !== "idle" && next !== "unavailable"
            const appearance = linkStates[next]
            const statusText = probeRunning ? "Mic test" : detail ?? appearance.label
            if (stateLabel.text !== statusText) stateLabel.text = statusText
            stateLabel.textColorOverride = appearance.color
            const micText = microphoneActive ? "Mic on" : "Mic off"
            if (mic.text !== micText) mic.text = micText
            mic.textColorOverride = microphoneActive ? palette.teal : palette.muted
            const voiceText = live && !probeRunning ? "Stop voice" : "Start voice"
            if (voice.label.text !== voiceText) voice.label.text = voiceText
            if (voice.control.inactive !== probeRunning) voice.control.inactive = probeRunning
            if (probe) {
                const probeText = probeRunning ? "Stop check" : "Check mic"
                const probeInactive = live && !probeRunning
                if (probe.label.text !== probeText) probe.label.text = probeText
                if (probe.control.inactive !== probeInactive) probe.control.inactive = probeInactive
            }
            meter?.update(state, getTime())
        },
        update(now: number): void {
            if (state === "idle" || state === "unavailable" || now < motionTime) return
            motionTime = now + 0.05
            meter?.update(state, now)
        },
    }
}
