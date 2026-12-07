import { Interactable, TargetingPriority } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import type { InteractorEvent, DragInteractorEvent } from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import { createChildSceneObjectWithParentLayer } from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import type { AnatomicalInstance } from "./AnatomicalRegistry"
import { anatomyBounds } from "./AnatomyGeometry"

export interface SpatialInput {
    start(event: InteractorEvent): void
    drag(event: DragInteractorEvent): void
    finish(event: InteractorEvent, canceled: boolean): void
    hover?(inside: boolean): void
}

export function createTarget(host: SceneObject, shapes: Shape[], handlers: SpatialInput, priority = TargetingPriority.High) {
    const colliders = shapes.map(shape => {
        const collider = host.createComponent("Physics.ColliderComponent") as ColliderComponent
        collider.shape = shape
        collider.intangible = false
        return collider
    })
    const input = host.createComponent(Interactable.getTypeName()) as Interactable
    input.targetingMode = 3
    input.targetingPriority = priority
    input.colliders = colliders
    input.enableInstantDrag = true
    input.onTriggerStart.add(event => handlers.start(event))
    input.onDragStart.add(event => handlers.drag(event))
    input.onDragUpdate.add(event => handlers.drag(event))
    input.onTriggerEnd.add(event => handlers.finish(event, false))
    input.onTriggerEndOutside.add(event => handlers.finish(event, false))
    input.onTriggerCanceled.add(event => handlers.finish(event, true))
    input.onHoverEnter.add(() => handlers.hover?.(true))
    input.onHoverExit.add(() => handlers.hover?.(false))
    return input
}

export function makeBox(size: vec3): Shape {
    const box = Shape.createBoxShape()
    box.size = size
    return box
}

export function createAnatomyTarget(instance: AnatomicalInstance, handlers: SpatialInput) {
    const id = instance.definition.id
    const target = createChildSceneObjectWithParentLayer("Pick " + id, instance.object)
    const meshPicking = instance.definition.pickMesh
        || ["membrane", "fibers", "vesicles", "ribosomes_free", "ribosomes_er", "nucleus", "er"].includes(id)
    const priority = id === "membrane" || instance.definition.enclosing ? TargetingPriority.Normal : TargetingPriority.High
    if (meshPicking) {
        const shapes = instance.surfaces.map(surface => {
            const shape = Shape.createMeshShape()
            shape.mesh = surface.visual.mesh
            return shape
        })
        // The cell envelope yields to internal targets along the same ray.
        createTarget(target, shapes, handlers, priority)
    } else {
        const { center, size } = anatomyBounds(instance)
        target.getTransform().setLocalPosition(center)
        createTarget(target, [makeBox(new vec3(Math.max(0.04, size.x), Math.max(0.04, size.y), Math.max(0.04, size.z)))],
            handlers, priority)
    }
    return target
}
