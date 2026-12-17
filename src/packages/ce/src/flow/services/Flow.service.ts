import {ReactiveArrayService, ReactiveArrayStore} from "@code0-tech/pictor";
import {
    ExecutionResult,
    FlowInput,
    FlowSetting,
    FlowType,
    FunctionDefinition,
    InlineReferenceValue,
    LiteralValue,
    Maybe,
    Mutation,
    Namespace,
    NamespaceProject,
    NamespacesProjectsFlowsCreateInput,
    NamespacesProjectsFlowsCreatePayload,
    NamespacesProjectsFlowsDeleteInput,
    NamespacesProjectsFlowsDeletePayload,
    NamespacesProjectsFlowsTriggerExecutionInput,
    NamespacesProjectsFlowsTriggerExecutionPayload,
    NamespacesProjectsFlowsUpdateInput,
    NamespacesProjectsFlowsUpdatePayload,
    NodeFunction,
    NodeParameter,
    NodeParameterValue,
    NodeParameterValueInput,
    Query,
    ReferencePathInput,
    ReferenceValue,
    SubFlowValue
} from "@code0-tech/sagittarius-graphql-types";
import {GraphqlClient} from "@core/util/graphql-client";
import flowsQuery from "@edition/flow/services/queries/Flows.query.graphql";
import flowQuery from "@edition/flow/services/queries/Flow.query.graphql";
import flowValidationStatusQuery from "@edition/flow/services/queries/FlowValidationStatus.query.graphql";
import flowExecutionResultQuery from "@edition/flow/services/queries/FlowExecutionResult.query.graphql";
import flowCreateMutation from "@edition/flow/services/mutations/Flow.create.mutation.graphql";
import flowDeleteMutation from "@edition/flow/services/mutations/Flow.delete.mutation.graphql";
import flowUpdateMutation from "@edition/flow/services/mutations/Flow.update.mutation.graphql";
import flowTriggerExecutionMutation from "@edition/flow/services/mutations/Flow.triggerExecution.mutation.graphql";
import {View} from "@code0-tech/pictor/dist/utils/view";
import {FlowView} from "@edition/flow/services/Flow.view";

export type FlowDependencies = {
    namespaceId: Namespace['id']
    projectId: NamespaceProject['id']
}

export class FlowService extends ReactiveArrayService<FlowView, FlowDependencies> {

    private readonly client: GraphqlClient
    private flowUpdateQueue: Array<FlowView["id"]>
    private i

    constructor(client: GraphqlClient, store: ReactiveArrayStore<View<FlowView>>) {
        super(store)
        this.client = client
        this.flowUpdateQueue = []
        this.i = 0
    }

    values(dependencies?: FlowDependencies): FlowView[] {
        const flows = super.values()
        if (!dependencies?.namespaceId || !dependencies.projectId) return flows

        const namespaceId = dependencies.namespaceId
        const projectId = dependencies.projectId
        const filtered = flows.filter(flow => flow.project?.id === projectId)

        if (filtered.length <= 0) {
            this.client.query<Query>({
                query: flowsQuery,
                variables: {
                    namespaceId: namespaceId,
                    projectId: projectId,

                    firstFlow: 50,
                    afterFlow: null,

                    firstNode: 50,
                    afterNode: null,

                    firstNodeParameter: 50,
                    afterNodeParameter: null,

                    firstSetting: 50,
                    afterSetting: null,

                    firstNodeResult: 50,
                    afterNodeResult: null
                }
            }).then(res => {
                const nodes = res.data?.namespace?.project?.flows?.nodes ?? []
                nodes.forEach(flow => {
                    if (flow && !this.hasById(flow.id)) {
                        this.set(this.i++, new View(flow))
                    }
                })
            })
        }

        return filtered
    }

    hasById(id: FlowView["id"]): boolean {
        const flow = super.values().find(f => f.id === id)
        return flow !== undefined
    }

    getById(id: FlowView['id'], dependencies?: FlowDependencies): FlowView | undefined {
        return this.values(dependencies).find(value => value.id === id);
    }

    protected removeParameterNode(flow: FlowView, node: {value?: Maybe<NodeParameterValue>}, keep?: Set<string>): void {
        const value = node?.value
        if (value?.__typename === "SubFlowValue") {
            this.removeSubFlowNodes(flow, value, keep)
        } else if (value?.__typename === "LiteralValue") {
            (value.references ?? []).forEach(reference => {
                if (reference?.value?.__typename === "SubFlowValue") {
                    this.removeSubFlowNodes(flow, reference.value as SubFlowValue, keep)
                }
            })
        }
    }

    private removeSubFlowNodes(flow: FlowView, subFlow: SubFlowValue, keep?: Set<string>): void {
        if (subFlow?.startingNodeId && keep?.has(subFlow.startingNodeId)) return

        const parameterNode = flow?.nodes?.nodes?.find(n => n?.id === subFlow?.startingNodeId)
        if (!parameterNode) return

        flow!.nodes!.nodes = flow!.nodes!.nodes!.filter(n => n?.id !== subFlow?.startingNodeId)
        let nextNodeId = parameterNode.nextNodeId
        while (nextNodeId) {
            const nextNode = flow!.nodes!.nodes!.find(n => n?.id === nextNodeId)
            if (nextNode) {
                flow!.nodes!.nodes = flow!.nodes!.nodes!.filter(n => n?.id !== nextNodeId)
                nextNodeId = nextNode.nextNodeId
            } else {
                nextNodeId = null
            }
        }
        parameterNode.parameters?.nodes?.forEach(p => {
            this.removeParameterNode(flow, p!!, keep)
        })
    }

    private collectStartingNodeIds(value?: Maybe<NodeParameterValue>): Set<string> {
        const ids = new Set<string>()
        if (!value) return ids
        if (value.__typename === "SubFlowValue" && value.startingNodeId) {
            ids.add(value.startingNodeId)
        } else if (value.__typename === "LiteralValue") {
            (value.references ?? []).forEach(reference => {
                if (reference?.value?.__typename === "SubFlowValue" && (reference.value as SubFlowValue).startingNodeId) {
                    ids.add((reference.value as SubFlowValue).startingNodeId!)
                }
            })
        }
        return ids
    }

    private nodeIds(flow: FlowView): Set<string> {
        return new Set((flow?.nodes?.nodes ?? [])
            .map(node => node?.id as string | undefined)
            .filter((id): id is string => !!id))
    }

    private collectReferencedNodeIds(value?: Maybe<NodeParameterValue>): Set<string> {
        if (!value) return new Set()

        if (value.__typename === "ReferenceValue") {
            const nodeFunctionId = value.nodeFunctionId as string | null | undefined
            return new Set(nodeFunctionId && nodeFunctionId !== "undefined" ? [nodeFunctionId] : [])
        }

        if (value.__typename === "LiteralValue") {
            return new Set((value.references ?? [])
                .flatMap(reference => [...this.collectReferencedNodeIds(reference?.value)]))
        }

        if (value.__typename === "SubFlowValue") {
            return new Set((value.parameters ?? [])
                .flatMap(parameter => [...this.collectReferencedNodeIds(parameter?.value)]))
        }

        return new Set()
    }

    private collectFlowReferencedNodeIds(flow: FlowView): Set<string> {
        return new Set((flow?.nodes?.nodes ?? []).flatMap(node =>
            (node?.parameters?.nodes ?? []).flatMap(parameter =>
                [...this.collectReferencedNodeIds(parameter?.value)])))
    }

    private prunedValue(value: Maybe<NodeParameterValue> | undefined, removedNodeIds: Set<string>): Maybe<NodeParameterValue> {
        if (!value) return null

        if (value.__typename === "ReferenceValue") {
            const nodeFunctionId = value.nodeFunctionId as string | null | undefined
            return nodeFunctionId && removedNodeIds.has(nodeFunctionId) ? null : value
        }

        if (value.__typename === "SubFlowValue") {
            const startingNodeId = value.startingNodeId as string | null | undefined
            if (startingNodeId && removedNodeIds.has(startingNodeId)) return null
            value.parameters = (value.parameters ?? []).map(parameter => ({
                ...parameter!,
                value: this.prunedValue(parameter?.value, removedNodeIds)
            }))
            return value
        }

        if (value.__typename !== "LiteralValue") return value

        const pruned = (value.references ?? []).map(reference => ({
            reference: reference,
            value: this.prunedValue(reference?.value, removedNodeIds)
        }))

        const keptReferences: InlineReferenceValue[] = pruned
            .filter(entry => !!entry.value)
            .map(entry => ({...entry.reference!, value: entry.value!}))

        if (keptReferences.length === (value.references?.length ?? 0)) {
            value.references = keptReferences
            return value
        }

        const droppedTokens = pruned
            .filter(entry => !entry.value)
            .map(entry => `\${${entry.reference?.signature}}`)

        const prunedLiteral = Array.isArray(value.value)
            ? (value.value as unknown[]).filter(entry => !droppedTokens.includes(entry as string))
            : typeof value.value === "string"
                ? droppedTokens.reduce<string>((text, token) => text.split(token).join(""), value.value)
                : value.value

        const empty = Array.isArray(prunedLiteral)
            ? prunedLiteral.length === 0
            : prunedLiteral === null || prunedLiteral === undefined || prunedLiteral === ""

        if (keptReferences.length === 0 && empty) return null

        value.references = keptReferences
        value.value = prunedLiteral as LiteralValue['value']
        return value
    }

    private removeNodeReferences(flow: FlowView, removedNodeIds: Set<string>): void {
        if (removedNodeIds.size === 0) return

        flow?.nodes?.nodes?.forEach(node =>
            node?.parameters?.nodes?.forEach(parameter => {
                if (!parameter) return
                parameter.value = this.prunedValue(parameter.value, removedNodeIds)
            }))
    }

    private removeOrphanedReferenceNodes(flow: FlowView, candidateNodeIds: Set<string>): void {
        if (candidateNodeIds.size === 0) return

        const nodeIdsBefore = this.nodeIds(flow)
        const referenced = this.collectFlowReferencedNodeIds(flow)
        const orphanNodeIds = [...candidateNodeIds]
            .filter(nodeId => !referenced.has(nodeId) && nodeIdsBefore.has(nodeId))

        orphanNodeIds.forEach(nodeId => {
            const orphan = flow.nodes?.nodes?.find(node => node?.id === nodeId)
            if (!orphan) return

            const previousNode = flow.nodes?.nodes?.find(node => node?.nextNodeId === nodeId)
            const parentSubFlow = previousNode ? undefined : this.getSubFlowByStartingNodeId(flow, nodeId as NodeFunction['id'])

            flow.nodes!.nodes = (flow.nodes?.nodes ?? []).filter(node => node?.id !== nodeId)
            orphan.parameters?.nodes?.forEach(parameter => this.removeParameterNode(flow, parameter!))

            if (previousNode) previousNode.nextNodeId = orphan.nextNodeId
            else if (parentSubFlow) parentSubFlow.startingNodeId = orphan.nextNodeId
            else if (flow.startingNodeId === nodeId) flow.startingNodeId = orphan.nextNodeId ?? undefined
        })

        const nodeIdsAfter = this.nodeIds(flow)
        this.removeNodeReferences(flow, new Set([...nodeIdsBefore].filter(nodeId => !nodeIdsAfter.has(nodeId))))
    }

    getNodeById(flowId: FlowView['id'], nodeId: NodeFunction['id']): NodeFunction | undefined {
        return this.getById(flowId)?.nodes?.nodes?.find(node => node?.id === nodeId)!!
    }

    getPayloadById(flowId: FlowView['id']): FlowInput {
        return this.getPayload(this.getById(flowId))
    }

    getPayload(flow: FlowView | undefined): FlowInput {
        const payload: FlowInput = {
            name: flow?.name!,
            type: flow?.type?.id!,
            settings: flow?.settings?.nodes?.map(setting => {
                return {
                    ...(setting?.cast ? {cast: setting.cast} : {}),
                    value: setting?.value ?? null,
                }
            }) ?? [],
            signature: flow?.signature,
            nodes: (flow?.nodes?.nodes ?? []).map(node => ({
                id: node?.id!,
                nextNodeId: node?.nextNodeId!,
                functionDefinitionId: node?.functionDefinition?.id!,
                parameters: (node?.parameters?.nodes ?? []).map(parameter => ({
                    ...(parameter?.cast ? {cast: parameter.cast} : {}),
                    value: this.mapParameterValue(parameter?.value),
                })),
            })),
            startingNodeId: flow?.startingNodeId!,
        }

        return payload
    }

    private mapParameterValue(value?: Maybe<NodeParameterValue>): NodeParameterValueInput {
        switch (value?.__typename) {
            case "SubFlowValue": {
                const subFlowName = value.functionDefinition?.names?.[0]?.content ?? value.name
                const subFlowDescription = value.functionDefinition?.descriptions?.[0]?.content ?? value.description
                return {
                    subFlowValue: {
                        ...(
                            value.startingNodeId ? {
                                startingNodeId: value.startingNodeId
                            } : value.functionDefinition?.identifier ? {
                                functionIdentifier: value.functionDefinition.identifier,
                            } : {}
                        ),
                        signature: value.signature ?? "",
                        ...(subFlowName ? {name: subFlowName} : {}),
                        ...(subFlowDescription ? {description: subFlowDescription} : {}),
                        // every parameter of a direct mapping sub flow has to be sent: a parameter without a
                        // value is the one the parent keeps control over, a parameter with a value is the one
                        // the user took over
                        parameters: (value.parameters ?? [])
                            .filter(parameter => !!parameter?.identifier)
                            .map(parameter => ({
                                identifier: parameter.identifier!,
                                ...(parameter.cast ? {cast: parameter.cast} : {}),
                                ...(parameter.value ? {value: this.mapParameterValue(parameter.value)} : {}),
                            })),
                    }
                }
            }

            case "LiteralValue":
                return {
                    literalValue: {
                        value: value.value!,
                        ...((value.references?.length ?? 0) > 0 ? {
                            references: value.references!.map(reference => ({
                                signature: reference?.signature ?? "",
                                value: this.mapParameterValue(reference?.value),
                            })),
                        } : {}),
                    },
                }

            case "ReferenceValue": {
                const v = value as ReferenceValue
                return {
                    referenceValue: {
                        ...(v.nodeFunctionId ? {nodeFunctionId: v.nodeFunctionId} : {}),
                        ...("parameterIndex" in v && "inputIndex" in v ?
                            {
                                parameterIndex: v.parameterIndex,
                                inputIndex: v.inputIndex
                            } : {}),
                        referencePath: v.referencePath?.map(referencePath => {
                            const reference: ReferencePathInput = {
                                path: referencePath.path
                            }
                            return reference
                        }) ?? [],
                    },
                }
            }

            default:
                return {literalValue: null}
        }
    }

    async deleteNodeById(flowId: FlowView['id'], nodeId: NodeFunction['id']): Promise<string | undefined> {
        const flow = this.getById(flowId)
        const node = this.getNodeById(flowId, nodeId)
        const previousNodes = flow?.nodes?.nodes?.find(n => n?.nextNodeId === nodeId)
        const index = this.values().findIndex(f => f.id === flowId)
        if (!flow || !node) return undefined

        const nodeIdsBefore = this.nodeIds(flow)

        let parentNode: Maybe<NodeFunction> | undefined
        let parentParameter: Maybe<NodeParameter> | undefined
        let parentSubFlow: SubFlowValue | undefined
        let parentLiteral: LiteralValue | undefined
        let parentReference: InlineReferenceValue | undefined

        for (const candidate of flow.nodes?.nodes ?? []) {
            for (const parameter of candidate?.parameters?.nodes ?? []) {
                const value = parameter?.value
                if (value?.__typename === "SubFlowValue" && value.startingNodeId === nodeId) {
                    parentNode = candidate
                    parentParameter = parameter
                    parentSubFlow = value
                    break
                }
                if (value?.__typename === "LiteralValue") {
                    const reference = value.references?.find(r => r?.value?.__typename === "SubFlowValue" && (r.value as SubFlowValue).startingNodeId === nodeId)
                    if (reference) {
                        parentNode = candidate
                        parentParameter = parameter
                        parentLiteral = value
                        parentReference = reference
                        parentSubFlow = reference.value as SubFlowValue
                        break
                    }
                }
            }
            if (parentNode) break
        }

        flow.nodes!.nodes = flow.nodes!.nodes!.filter(n => n?.id !== nodeId)
        node.parameters?.nodes?.forEach(p => this.removeParameterNode(flow, p!!))


        if (previousNodes) {
            previousNodes.nextNodeId = node.nextNodeId
        } else {
            if (!parentNode) flow.startingNodeId = node.nextNodeId ?? undefined
        }

        if (parentSubFlow) {
            if (node.nextNodeId) {
                parentSubFlow.startingNodeId = node.nextNodeId
            } else if (parentLiteral && parentReference) {
                parentLiteral.references = (parentLiteral.references ?? []).filter(r => r !== parentReference)
                parentLiteral.value = (parentLiteral.value ?? []).filter((v: unknown) => v !== `\${${parentReference!.signature}}`)
            } else if (parentParameter) {
                parentParameter.value = undefined
            }
        }

        const nodeIdsAfter = this.nodeIds(flow)
        this.removeNodeReferences(flow, new Set([...nodeIdsBefore].filter(id => !nodeIdsAfter.has(id))))

        flow.editedAt = new Date().toISOString()

        this.set(index, new View(flow))
        await this.syncFlow(flowId)

        return previousNodes?.id ?? parentNode?.id ?? flow.id ?? undefined
    }

    async removeParameterMapping(flowId: FlowView['id'], parentNodeId: NodeFunction['id'], parameterIndex: number, referenceSignature?: string): Promise<void> {
        const flow = this.getById(flowId)
        const index = this.values().findIndex(f => f.id === flowId)
        if (!flow) return

        const node = flow.nodes?.nodes?.find(n => n?.id === parentNodeId)
        const parameter = node?.parameters?.nodes?.[parameterIndex]
        if (!parameter) return

        const nodeIdsBefore = this.nodeIds(flow)
        const previousReferences = this.collectReferencedNodeIds(parameter.value)
        const value = parameter.value
        if (value?.__typename === "LiteralValue" && referenceSignature) {
            const reference = value.references?.find(r => r?.signature === referenceSignature)
            if (reference?.value?.__typename === "SubFlowValue") {
                this.removeSubFlowNodes(flow, reference.value as SubFlowValue)
            }
            value.references = (value.references ?? []).filter(r => r?.signature !== referenceSignature)
            value.value = (value.value ?? []).filter((v: unknown) => v !== `\${${referenceSignature}}`)
            if ((value.references?.length ?? 0) === 0) parameter.value = undefined
        } else if (value?.__typename === "SubFlowValue") {
            this.removeSubFlowNodes(flow, value)
            parameter.value = undefined
        }

        const nodeIdsAfter = this.nodeIds(flow)
        this.removeNodeReferences(flow, new Set([...nodeIdsBefore].filter(id => !nodeIdsAfter.has(id))))
        this.removeOrphanedReferenceNodes(flow, previousReferences)

        flow.editedAt = new Date().toISOString()

        this.set(index, new View(flow))
        await this.syncFlow(flowId)
    }

    addNodeById(flowId: FlowView['id'], node: NodeFunction): NodeFunction['id'] {
        const flow = this.getById(flowId)
        const index = this.values().findIndex(f => f.id === flowId)

        if (!flow) return

        const nextNodeIndex: number = Math.max(0, ...flow.nodes?.nodes?.map(node => Number(node?.id?.match(/NodeFunction\/(\d+)$/)?.[1] ?? 0)) ?? [0])
        const nextNodeId: NodeFunction['id'] = `gid://sagittarius/NodeFunction/${nextNodeIndex + 1}`
        const addingNode: NodeFunction = {
            ...JSON.parse(JSON.stringify(node)),
            id: nextNodeId,
        }

        flow.nodes?.nodes?.push(addingNode)
        this.set(index, new View(flow))

        return addingNode.id

    }

    addPreviousNodeById(flowId: FlowView['id'], nodeId: NodeFunction['id'] | null, previousNode: NodeFunction): NodeFunction['id'] | undefined {
        const flow = this.getById(flowId)
        const node = nodeId ? this.getNodeById(flowId, nodeId) : undefined

        if (!flow || (nodeId && !node)) return undefined

        const nextNodeIndex: number = Math.max(0, ...flow.nodes?.nodes?.map(node => Number(node?.id?.match(/NodeFunction\/(\d+)$/)?.[1] ?? 0)) ?? [0])
        const addingNodeId: NodeFunction['id'] = `gid://sagittarius/NodeFunction/${nextNodeIndex + 1}`
        const addingNode: NodeFunction = {
            ...JSON.parse(JSON.stringify(previousNode)),
            id: addingNodeId,
            nextNodeId: nodeId ?? flow.startingNodeId,
        }

        const parentNode = nodeId ? flow.nodes?.nodes?.find(n => n?.nextNodeId === nodeId) : undefined
        const parentSubFlow = nodeId && !parentNode && flow.startingNodeId !== nodeId
            ? this.getSubFlowByStartingNodeId(flow, nodeId)
            : undefined

        if (parentNode) {
            parentNode.nextNodeId = addingNodeId
        } else if (parentSubFlow) {
            parentSubFlow.startingNodeId = addingNodeId
        } else if (!nodeId || flow.startingNodeId === nodeId) {
            flow.startingNodeId = addingNodeId
        } else {
            return undefined
        }

        flow.nodes?.nodes?.push(addingNode)
        flow.editedAt = new Date().toISOString()

        return addingNode.id
    }

    private getSubFlowByStartingNodeId(flow: FlowView, nodeId: NodeFunction['id']): SubFlowValue | undefined {
        for (const node of flow.nodes?.nodes ?? []) {
            for (const parameter of node?.parameters?.nodes ?? []) {
                const value = parameter?.value
                if (value?.__typename === "SubFlowValue" && value.startingNodeId === nodeId) return value
                if (value?.__typename === "LiteralValue") {
                    const reference = value.references?.find(r => r?.value?.__typename === "SubFlowValue" && (r.value as SubFlowValue).startingNodeId === nodeId)
                    if (reference) return reference.value as SubFlowValue
                }
            }
        }
        return undefined
    }

    async addNextNodeById(flowId: FlowView['id'], parentNodeId: NodeFunction['id'] | null, nextNode: NodeFunction): Promise<NodeFunction['id'] | undefined> {
        const flow = this.getById(flowId)
        const index = this.values().findIndex(f => f.id === flowId)
        const parentNode = parentNodeId ? this.getNodeById(flowId, parentNodeId) : undefined

        if (!flow || (parentNodeId && !parentNode)) return undefined

        const nextNodeIndex: number = Math.max(0, ...flow.nodes?.nodes?.map(node => Number(node?.id?.match(/NodeFunction\/(\d+)$/)?.[1] ?? 0)) ?? [0])
        const nextNodeId: NodeFunction['id'] = `gid://sagittarius/NodeFunction/${nextNodeIndex + 1}`
        const addingNode: NodeFunction = {
            ...JSON.parse(JSON.stringify(nextNode)),
            id: nextNodeId,
        }

        if (parentNode && parentNode.nextNodeId) {
            addingNode.nextNodeId = parentNode.nextNodeId
        } else if (!parentNode && flow.startingNodeId) {
            addingNode.nextNodeId = flow.startingNodeId
        }

        flow.nodes?.nodes?.push(addingNode)

        if (parentNode) {
            parentNode.nextNodeId = addingNode.id
        } else {
            flow.startingNodeId = addingNode.id
        }

        flow.editedAt = new Date().toISOString()

        this.set(index, new View(flow))
        await this.syncFlow(flowId)

        return addingNode.id
    }

    async setSettingValue(flowId: FlowView['id'], parameterIndex: number, value: FlowSetting['value'], flowType: FlowType, cast?: string | null): Promise<void> {
        const flow = this.getById(flowId)
        const index = this.values().findIndex(f => f.id === flowId)
        if (!flow) return

        if (!flow.settings) {
            flow.settings = {
                nodes: []
            }
        }

        if (!flow.settings.nodes) {
            flow.settings.nodes = []
        }

        flow.settings.nodes = flowType?.flowTypeSettings?.nodes?.map((flowTypeSetting, index) => {
            const flowSetting = flow.settings?.nodes?.[index]
            if (!flowSetting) {
                return {
                    __typename: 'FlowSetting',
                    value: flowTypeSetting?.defaultValue !== null && flowTypeSetting?.defaultValue !== undefined ? flowTypeSetting?.defaultValue : null,
                }
            }

            return flowSetting
        }) ?? []

        const setting: Maybe<FlowSetting> | undefined = flow.settings?.nodes?.[parameterIndex]

        if (!setting && flow.settings && flow.settings.nodes) {

            const localParameter: FlowSetting = {
                value: null
            }

            localParameter.value = value as FlowSetting['value']
            if (cast !== undefined) localParameter.cast = cast
            flow.editedAt = new Date().toISOString()
            flow.settings.nodes[parameterIndex] = (localParameter)

        } else if (setting) {
            setting.value = value as FlowSetting['value']
            if (cast !== undefined) setting.cast = cast
            flow.editedAt = new Date().toISOString()
        }

        this.set(index, new View(flow))
        await this.syncFlow(flowId)
    }

    async setParameterValue(flowId: FlowView['id'], nodeId: NodeFunction['id'], parameterIndex: number, value?: LiteralValue | ReferenceValue | SubFlowValue, functionDefinition?: FunctionDefinition, cast?: string | null, removeOrphanedReferenceNodes?: boolean): Promise<void> {

        const flow = this.getById(flowId)
        const index = this.values().findIndex(f => f.id === flowId)
        if (!flow) return
        const node = this.getNodeById(flowId, nodeId)
        if (!node) return

        if (!node.parameters) {
            node.parameters = {
                nodes: []
            }
        }

        if (!node.parameters.nodes) {
            node.parameters.nodes = []
        }

        node.parameters.nodes = functionDefinition?.parameterDefinitions?.nodes?.map((nodeParameterDefinition, index) => {
            const nodeParameter = node.parameters?.nodes?.[index]
            if (!nodeParameter) {
                return {
                    __typename: "NodeParameter",
                    value: nodeParameterDefinition?.defaultValue !== null && nodeParameterDefinition?.defaultValue !== undefined ? nodeParameterDefinition?.defaultValue : null,
                }
            }

            return nodeParameter
        }) ?? []

        const parameter = node.parameters?.nodes?.[parameterIndex]
        if (!parameter && node.parameters && node.parameters.nodes) {

            const localParameter: NodeParameter = {
                __typename: "NodeParameter",
                value: null
            }

            localParameter.value = value as LiteralValue | ReferenceValue | SubFlowValue
            if (cast !== undefined) localParameter.cast = cast
            flow.editedAt = new Date().toISOString()
            node.parameters.nodes[parameterIndex] = (localParameter)

        } else if (parameter) {
            const nodeIdsBefore = this.nodeIds(flow)
            const previousReferences = this.collectReferencedNodeIds(parameter.value)

            this.removeParameterNode(flow, parameter, this.collectStartingNodeIds(value))
            parameter.value = value as LiteralValue | ReferenceValue | SubFlowValue
            if (cast !== undefined) parameter.cast = cast

            const nodeIdsAfter = this.nodeIds(flow)
            this.removeNodeReferences(flow, new Set([...nodeIdsBefore].filter(id => !nodeIdsAfter.has(id))))

            if (removeOrphanedReferenceNodes) {
                const keptReferences = this.collectReferencedNodeIds(value)
                this.removeOrphanedReferenceNodes(flow, new Set([...previousReferences].filter(id => !keptReferences.has(id))))
            }

            flow.editedAt = new Date().toISOString()
        }


        this.set(index, new View(flow))
        await this.syncFlow(flowId)
    }

    getSubFlowValue(flowId: FlowView['id'], nodeId: NodeFunction['id'], parameterIndex: number, referenceSignature?: string): SubFlowValue | undefined {
        const value = this.getNodeById(flowId, nodeId)?.parameters?.nodes?.[parameterIndex]?.value
        if (value?.__typename === "SubFlowValue") return value
        if (value?.__typename !== "LiteralValue") return undefined
        const reference = value.references?.find(candidate =>
            candidate?.value?.__typename === "SubFlowValue"
            && (referenceSignature === undefined || candidate.signature === referenceSignature))
        return reference?.value as SubFlowValue | undefined
    }

    async setSubFlowParameterValue(flowId: FlowView['id'], nodeId: NodeFunction['id'], parameterIndex: number, referenceSignature: string | undefined, identifier: string, value?: Maybe<NodeParameterValue>, functionDefinition?: FunctionDefinition, cast?: string | null, removeOrphanedReferenceNodes?: boolean): Promise<void> {

        const flow = this.getById(flowId)
        const index = this.values().findIndex(candidate => candidate.id === flowId)
        const subFlow = this.getSubFlowValue(flowId, nodeId, parameterIndex, referenceSignature)
        if (!flow || !subFlow || index < 0) return

        // a direct mapping sub flow is mapped by position, so its parameters always carry every parameter
        // definition in definition order - the ones the parent controls with a null value
        const orderedParameters = (functionDefinition?.parameterDefinitions?.nodes ?? [])
            .flatMap(parameterDefinition => (!parameterDefinition?.identifier || parameterDefinition.removedAt) ? [] : [
                subFlow.parameters?.find(candidate => candidate?.identifier === parameterDefinition.identifier) ?? {
                    __typename: "SubFlowValueParameter" as const,
                    identifier: parameterDefinition.identifier,
                    value: null,
                }
            ])
        if (orderedParameters.length > 0) subFlow.parameters = orderedParameters

        const parameter = subFlow.parameters?.find(candidate => candidate?.identifier === identifier)
        const nodeIdsBefore = this.nodeIds(flow)
        const previousReferences = this.collectReferencedNodeIds(parameter?.value)

        if (!parameter) {
            subFlow.parameters = [...(subFlow.parameters ?? []), {
                __typename: "SubFlowValueParameter",
                identifier: identifier,
                cast: cast ?? null,
                value: value ?? null,
            }]
        } else {
            this.removeParameterNode(flow, {value: parameter.value}, this.collectStartingNodeIds(value))
            parameter.value = value ?? null
            if (cast !== undefined) parameter.cast = cast
        }

        const nodeIdsAfter = this.nodeIds(flow)
        this.removeNodeReferences(flow, new Set([...nodeIdsBefore].filter(id => !nodeIdsAfter.has(id))))

        if (removeOrphanedReferenceNodes) {
            const keptReferences = this.collectReferencedNodeIds(value)
            this.removeOrphanedReferenceNodes(flow, new Set([...previousReferences].filter(id => !keptReferences.has(id))))
        }

        flow.editedAt = new Date().toISOString()

        this.set(index, new View(flow))
        await this.syncFlow(flowId)
    }

    private async syncFlow(flowId: FlowView["id"]) {

        const alreadyQueued = this.flowUpdateQueue.includes(flowId)
        if (alreadyQueued) return Promise.resolve()

        this.flowUpdateQueue.push(flowId)

        setTimeout(async () => {
            const flow = this.values().find(f => f.id === flowId)
            const flowInput = this.getPayloadById(flowId)

            this.flowUpdateQueue.splice(this.flowUpdateQueue.indexOf(flowId), 1)
            // A manual execution may have already saved this revision.
            if (!flow?.editedAt || !flowInput || !flowId) return
            await this.flowUpdate({flowId, flowInput})
        }, 1000 * 60) // 1 min
    }

    async flowCreate(payload: NamespacesProjectsFlowsCreateInput): Promise<NamespacesProjectsFlowsCreatePayload | undefined> {
        const result = await this.client.mutate<Mutation, NamespacesProjectsFlowsCreateInput>({
            mutation: flowCreateMutation,
            variables: {
                ...payload
            }
        })

        if (result.data && result.data.namespacesProjectsFlowsCreate && result.data.namespacesProjectsFlowsCreate.flow) {
            const mutationFlow = result.data.namespacesProjectsFlowsCreate.flow
            if (!this.hasById(mutationFlow.id) && mutationFlow?.project?.id && mutationFlow?.project?.namespace?.id) {

                this.client.query<Query>({
                    query: flowQuery,
                    variables: {
                        namespaceId: mutationFlow.project.namespace.id,
                        projectId: mutationFlow?.project.id,
                        flowId: mutationFlow.id,

                        firstNode: 50,
                        afterNode: null,

                        firstNodeParameter: 50,
                        afterNodeParameter: null,

                        firstSetting: 50,
                        afterSetting: null,

                        firstNodeResult: 50,
                        afterNodeResult: null
                    }
                }).then(res => {
                    const flow = res.data?.namespace?.project?.flow
                    this.add(new View(flow!))
                })
            } else {
                mutationFlow.nodes = {nodes: []}
                this.add(new View(mutationFlow))
            }
        }

        return result.data?.namespacesProjectsFlowsCreate ?? undefined
    }

    async flowDelete(payload: NamespacesProjectsFlowsDeleteInput): Promise<NamespacesProjectsFlowsDeletePayload | undefined> {
        const result = await this.client.mutate<Mutation, NamespacesProjectsFlowsDeleteInput>({
            mutation: flowDeleteMutation,
            variables: {
                ...payload
            }
        })

        if (result.data && result.data.namespacesProjectsFlowsDelete && result.data.namespacesProjectsFlowsDelete.flow) {
            const flow = result.data.namespacesProjectsFlowsDelete.flow
            const index = this.values().findIndex(f => f.id === flow.id)
            this.delete(index)

        }

        return result.data?.namespacesProjectsFlowsDelete ?? undefined
    }

    async flowUpdate(payload: NamespacesProjectsFlowsUpdateInput, force?: boolean): Promise<NamespacesProjectsFlowsUpdatePayload | undefined> {

        const flow = this.getById(payload.flowId)

        if (!flow) return Promise.reject()

        const result = await this.client.mutate<Mutation, NamespacesProjectsFlowsUpdateInput>({
            mutation: flowUpdateMutation,
            variables: {
                ...payload
            }
        })

        if (result.data && result.data.namespacesProjectsFlowsUpdate && result.data.namespacesProjectsFlowsUpdate.flow) {
            const flowIndex = this.values().findIndex(f => f.id === payload.flowId)

            if (force) {
                this.client.query<Query>({
                    query: flowQuery,
                    fetchPolicy: "network-only",
                    variables: {
                        namespaceId: flow?.project?.namespace?.id,
                        projectId: flow?.project?.id,
                        flowId: flow?.id,

                        firstNode: 50,
                        afterNode: null,

                        firstNodeParameter: 50,
                        afterNodeParameter: null,

                        firstSetting: 50,
                        afterSetting: null,

                        firstNodeResult: 50,
                        afterNodeResult: null
                    }
                }).then(res => {
                    const lflow = res.data?.namespace?.project?.flow! as FlowView
                    lflow.updatedAt = new Date().toISOString()
                    lflow.editedAt = undefined
                    this.set(flowIndex, new View(lflow!))
                })
            } else {
                flow.updatedAt = new Date().toISOString()
                flow.validationStatus = result.data.namespacesProjectsFlowsUpdate.flow.validationStatus
                flow.editedAt = undefined
                this.set(flowIndex, new View(flow))
            }
        }

        return result.data?.namespacesProjectsFlowsUpdate ?? undefined
    }

    // A successful save only queues validation. Running immediately can execute the old file reference.
    async waitForValidation(flowId: FlowView["id"], signal: AbortSignal) {
        const flow = this.getById(flowId)
        if (!flow?.project?.id || !flow.project.namespace?.id) throw new Error("Couldn’t load the workflow.")
        const variables = {flowId, projectId: flow.project.id, namespaceId: flow.project.namespace.id}
        const deadline = Date.now() + 30000
        while (Date.now() < deadline) {
            signal.throwIfAborted()
            const response = await this.client.query<Query>({
                query: flowValidationStatusQuery, variables, fetchPolicy: "no-cache"
            })
            signal.throwIfAborted()
            const status = response.data?.namespace?.project?.flow?.validationStatus
            if (status === "VALID") return
            if (status !== "UNVALIDATED") throw new Error("Check the workflow parameters before running.")
            await new Promise(resolve => setTimeout(resolve, 500))
        }
        throw new Error("Validation is still in progress. Try again in a moment.")
    }

    async triggerExecution(payload: NamespacesProjectsFlowsTriggerExecutionInput): Promise<NamespacesProjectsFlowsTriggerExecutionPayload | undefined> {
        const result = await this.client.mutate<Mutation, NamespacesProjectsFlowsTriggerExecutionInput>({
            mutation: flowTriggerExecutionMutation,
            variables: {
                ...payload
            }
        })

        return result.data?.namespacesProjectsFlowsTriggerExecution ?? undefined
    }

    // the execution subscription only announces an execution by its identifier, so the result itself has
    // to be fetched before it can go into the store
    async loadExecutionResult(flowId: FlowView['id'], executionIdentifier: string): Promise<void> {
        const flow = this.getById(flowId)
        if (!flow?.project?.namespace?.id || !flow.project.id) return

        const result = await this.client.query<Query>({
            query: flowExecutionResultQuery,
            fetchPolicy: "network-only",
            variables: {
                namespaceId: flow.project.namespace.id,
                projectId: flow.project.id,
                flowId: flowId,
                executionIdentifier: executionIdentifier,

                firstNodeResult: 50,
                afterNodeResult: null
            }
        })

        const executionResult = result.data?.namespace?.project?.flow?.executionResult
        if (!executionResult) return

        this.addExecutionResult(flowId, executionResult)
    }

    addExecutionResult(flowId: FlowView['id'], executionResult: ExecutionResult): void {
        const flow = this.getById(flowId)
        const index = this.values().findIndex(f => f.id === flowId)
        if (!flow || index < 0) return

        const existingNodes = flow.executionResults?.nodes ?? []
        if (existingNodes.some(node => node?.id === executionResult.id)) return

        flow.executionResults = {
            __typename: "ExecutionResultConnection",
            ...flow.executionResults,
            count: (flow.executionResults?.count ?? 0) + 1,
            nodes: [...existingNodes, executionResult],
        }

        this.set(index, new View(flow))
    }

}