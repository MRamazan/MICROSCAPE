import { AnatomyDefinition, SpecimenDefinition } from "./SpecimenCatalog"

export interface LocalPose {
    readonly position: vec3
    readonly rotation: quat
    readonly scale: vec3
}

export interface AnatomySurface {
    readonly visual: RenderMeshVisual
    readonly meshName: string
    readonly materials: readonly Material[]
}

export interface AnatomicalInstance {
    readonly definition: AnatomyDefinition
    readonly object: SceneObject
    readonly nativeParent: SceneObject
    readonly nativePose: LocalPose
    readonly surfaces: readonly AnatomySurface[]
}

export function readLocalPose(transform: Transform): LocalPose {
    return {
        position: transform.getLocalPosition(),
        rotation: transform.getLocalRotation(),
        scale: transform.getLocalScale(),
    }
}

export class AnatomicalRegistry {
    private readonly byId = new Map<string, AnatomicalInstance>()
    readonly issues: string[] = []

    constructor(specimen: SpecimenDefinition, root: SceneObject) {
        if (root.name !== specimen.rootName) {
            this.issues.push(`Expected specimen root "${specimen.rootName}", found "${root.name}".`)
            return
        }

        const nodes = new Map<string, SceneObject[]>()
        const pending = [root]
        while (pending.length > 0) {
            const node = pending.pop()
            const matches = nodes.get(node.name) ?? []
            matches.push(node)
            nodes.set(node.name, matches)
            for (let index = 0; index < node.getChildrenCount(); index++) {
                pending.push(node.getChild(index))
            }
        }

        const definitions = new Map(specimen.anatomy.map(definition => [definition.id, definition]))
        for (const definition of specimen.anatomy) {
            const matches = nodes.get(definition.nodeName) ?? []
            const parentDefinition = definition.parentId === null ? undefined : definitions.get(definition.parentId)
            const parentMatches = definition.parentId === null ? [root] : nodes.get(parentDefinition?.nodeName ?? "")
            if (matches.length !== 1 || parentMatches?.length !== 1) {
                this.issues.push(`${definition.id}: expected one imported node and one parent.`)
                continue
            }

            const object = matches[0]
            const nativeParent = parentMatches[0]
            if (!object.getParent()?.isSame(nativeParent)) {
                this.issues.push(`${definition.id}: imported parent differs from the manifest.`)
                continue
            }

            const visuals = object.getComponents("Component.RenderMeshVisual") as RenderMeshVisual[]
            const surfaces = visuals.map(visual => {
                const materials = Array.from({ length: visual.getMaterialsCount() },
                    (_, index) => visual.getMaterial(index))
                return { visual, meshName: visual.mesh?.name ?? "", materials }
            })
            if (surfaces.length === 0 || surfaces.some(surface => !surface.meshName || !surface.materials.length)) {
                this.issues.push(`${definition.id}: missing imported mesh or material.`)
                continue
            }

            this.byId.set(definition.id, {
                definition,
                object,
                nativeParent,
                nativePose: readLocalPose(object.getTransform()),
                surfaces,
            })
        }
    }

    all(): readonly AnatomicalInstance[] {
        return Array.from(this.byId.values()).filter(instance => !isNull(instance.object))
    }

    resolve(id: string): AnatomicalInstance | null {
        const instance = this.byId.get(id)
        return instance && !isNull(instance.object) ? instance : null
    }
}
