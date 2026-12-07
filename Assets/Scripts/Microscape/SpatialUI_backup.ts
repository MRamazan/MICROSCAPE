import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button"
import { TextAlignment } from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import { addContentToElement } from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import { FlexItem } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import { FlexLayout } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import { FlexAlign, FlexDirection, FlexJustify } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import { CanvasController } from "UIKit.lspkg/Scripts/Utility/CanvasController"
import { createChildSceneObjectWithParentLayer as child } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import { applyInstrumentFont, holoButton, holoControlPlate, holoSurface, palette } from "./Holographic"
import type { InstrumentTextRole } from "./Holographic"
import { makeLines } from "./SpatialVisuals"

export const informationCardWidth = 23.5
export const informationCardHeight = 15.5
const actionGap = 0.32
const inspectionButtonWidth = 8.8
const inspectionRowHeight = 3.4
const inspectionRowOffset = 1.91
export const inspectionControls = {
    buttonWidth: inspectionButtonWidth, rowHeight: inspectionRowHeight, rowOffset: inspectionRowOffset,
    columnOffset: (inspectionButtonWidth + actionGap) / 2,
    width: inspectionButtonWidth * 2 + actionGap, height: inspectionRowOffset * 2 + inspectionRowHeight,
}

export function childHost(parent: SceneObject, name: string): SceneObject {
    for (let index = 0; index < parent.getChildrenCount(); index++) {
        const host = parent.getChild(index)
        if (host.name === name) return host
    }
    throw new Error("Missing spatial control host: " + name)
}

export function instrumentLabel(host: SceneObject, value: string, size: number, width: number, height: number,
    left = false, role: InstrumentTextRole = "control") {
    const content = addContentToElement(host, {
        text: value, textSize: size, textAlignment: left ? TextAlignment.Left : TextAlignment.Center,
        sizeOverride: new vec2(width, height),
    })
    content.useTextColorOverride = true
    content.textColorOverride = palette.ice
    const apply = () => applyInstrumentFont(content.textComponent ?? null, role)
    content.onInitialized.add(apply)
    apply()
    return content
}

export function makeGripLabel(host: SceneObject, material: Material, text: string, width: number, accent: vec4,
    symbol: "translate" | "rotate" | "scale", inspection = false) {
    const height = inspection ? inspectionControls.rowHeight : 2.65
    new CanvasController(host).ensure(new vec2(width, height))
    const plate = inspection ? holoControlPlate(host, material, width, height, accent, palette.inspectionGlass) : null
    const surface = plate ? { setOpacity: (opacity: number) => plate.setAccent(opacity > 0.96 ? palette.ice : accent) }
        : holoSurface(host, "Instrument Grip", material, width, height, { accent, depth: 0.24 })
    const title = child("Grip Label", host)
    title.getTransform().setLocalPosition(new vec3(0.62, 0, 0.11))
    const glyph = child("Motion Mark", host)
    glyph.getTransform().setLocalPosition(new vec3(-width / 2 + (inspection ? 1.28 : 1.05), 0, 0.11))
    const p = (x: number, y: number) => new vec3(x, y, 0)
    const illustrate: Record<typeof symbol, vec3[][]> = {
        translate: [[p(-0.52, 0), p(0.52, 0)], [p(-0.26, 0.25), p(-0.52, 0), p(-0.26, -0.25)],
            [p(0.26, 0.25), p(0.52, 0), p(0.26, -0.25)]],
        rotate: [[p(0.43, 0.11), p(0.24, 0.44), p(-0.25, 0.44), p(-0.46, 0.12), p(-0.43, -0.22), p(-0.04, -0.44), p(0.30, -0.32)],
            [p(0.08, 0.12), p(0.43, 0.11), p(0.42, 0.45)]],
        scale: [[p(0, 0.44), p(0.42, 0), p(0, -0.44), p(-0.42, 0), p(0, 0.44)], [p(-0.62, 0), p(0.62, 0)]],
    }
    const icon = makeLines(glyph, "Grip Symbol", material, accent, illustrate[symbol])
    if (inspection) {
        icon.material.mainPass.lineWidth = 2
        icon.material.mainPass.blendMode = BlendMode.Normal
    }
    const role = symbol === "scale" && !inspection ? "number" : "control"
    return { surface, label: instrumentLabel(title, text, inspection ? 60 : 50, width - 1.55, height - 0.05, false, role) }
}

export function makeActionRow(parent: SceneObject, material: Material,
    actions: readonly { title: string, width: number, run: () => void, accent?: vec4, edgeOrder?: number }[], inspection = false) {
    const height = inspection ? inspectionControls.rowHeight : 3.15
    const gap = actionGap
    const width = actions.reduce((sum, action) => sum + action.width, 0) + (actions.length - 1) * gap
    new CanvasController(parent).ensure(new vec2(width, height))
    const flex = parent.createComponent(FlexLayout.getTypeName()) as FlexLayout
    flex.direction = FlexDirection.Row
    flex.justifyContent = FlexJustify.Center
    flex.alignItems = FlexAlign.Center
    flex.width = width
    flex.height = height
    flex.columnGap = gap
    const buttons = actions.map(action => {
        const host = child(action.title, parent)
        const item = host.createComponent(FlexItem.getTypeName()) as FlexItem
        item.overrideWidth = action.width
        item.overrideHeight = height
        item.flexShrink = 0
        const button = host.createComponent(Button.getTypeName()) as Button
        const plate = holoControlPlate(host, material, action.width, height, action.accent,
            inspection ? palette.inspectionGlass : palette.glass, action.edgeOrder)
        holoButton(button)
        button.size = new vec3(action.width, height, 1)
        button.initialize()
        button.onTriggerUp.add(action.run)
        const content = instrumentLabel(host, action.title, inspection ? 60 : 52, action.width - 0.45, height - 0.2)
        return { button, content, plate }
    })
    flex.refreshChildren()
    return buttons
}

export function makeInformationCard(host: SceneObject, material: Material, pin: () => void, dismiss: () => void) {
    const width = informationCardWidth
    const height = informationCardHeight
    new CanvasController(host).ensure(new vec2(width, height))
    const surface = holoSurface(host, "Curved Anatomy Annotation", material, width, height,
        { accent: palette.teal, depth: 1.12 })
    const layout = child("Information Card Content", host)
    layout.getTransform().setLocalPosition(new vec3(0, 0, 0.14))
    const flex = layout.createComponent(FlexLayout.getTypeName()) as FlexLayout
    flex.direction = FlexDirection.Column
    flex.justifyContent = FlexJustify.Center
    flex.alignItems = FlexAlign.Center
    flex.width = width
    flex.height = height
    flex.rowGap = 0.2
    function row(name: string, h: number) {
        const object = child(name, layout)
        const item = object.createComponent(FlexItem.getTypeName()) as FlexItem
        item.overrideWidth = width - 2.0
        item.overrideHeight = h
        item.flexShrink = 0
        return object
    }
    const title = instrumentLabel(row("Anatomical Name", 2.25), "", 59, 21.5, 2.25, true, "heading")
    const kind = instrumentLabel(row("Functional Classification", 1.60), "", 42, 21.5, 1.60, true)
    kind.textColorOverride = palette.ice
    const detail = instrumentLabel(row("Biological Function", 7.8), "", 55, 21.5, 7.8, true, "body")
    const buttons = makeActionRow(row("Card Actions", 3.16), material,
        [{ title: "Pin", width: 5.4, run: pin, edgeOrder: 1 }, { title: "Dismiss", width: 6.35, run: dismiss, edgeOrder: 1 }])
    flex.refreshChildren()
    return { title, kind, detail, buttons, surface }
}

export function makeLocatorCue(parent: SceneObject, material: Material, cancel: () => void) {
    const textHost = child("Locator Direction", parent)
    textHost.getTransform().setLocalPosition(new vec3(0, 1.7, 0.12))
    new CanvasController(textHost).ensure(new vec2(19.5, 4.5))
    holoSurface(textHost, "Direction Plate", material, 19.5, 4.5, { accent: palette.amber, depth: 0.50 })
    const text = instrumentLabel(textHost, "", 46, 18.5, 4.25)
    const cancelHost = child("Locator Cancel Control", parent)
    cancelHost.getTransform().setLocalPosition(new vec3(0, -2.3, 0.12))
    makeActionRow(cancelHost, material, [{ title: "Cancel", width: 5.6, run: cancel, accent: palette.amber }])
    return text
}
