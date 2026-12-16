import {createRef, useImperativeHandle} from "react";
import {act, fireEvent, screen} from "@testing-library/react";
import {ContextStoreProvider, useReactiveArrayService} from "@code0-tech/pictor";
import type {FunctionDefinition, NamespacesProjectsFlowsUpdateInput} from "@code0-tech/sagittarius-graphql-types";
import {ReactFlowProvider} from "@xyflow/react";
import {useParams} from "next/navigation";
import {afterEach, describe, expect, it, vi} from "vitest";
import type {GraphqlClient} from "@core/util/graphql-client";
import {FlowService} from "@edition/flow/services/Flow.service";
import type {FlowView} from "@edition/flow/services/Flow.view";
import flowUpdate from "@edition/flow/services/mutations/Flow.update.mutation.graphql";
import {renderWithProviders} from "@test/utils/renderWithProviders";
import {FlowPanelLayoutComponent} from "./FlowPanelLayoutComponent";

vi.mock("@code0-tech/pictor/dist/components/toast/Toast", () => ({toast: vi.fn()}))

const flowId = "gid://sagittarius/Flow/3"
const nodeId = "gid://sagittarius/NodeFunction/4"
const definition = {id: "gid://sagittarius/FunctionDefinition/5", parameterDefinitions: {nodes: [{}]}} as FunctionDefinition

const createClient = (rejectFirstSave = false) => {
    const saved = {value: "original", attempts: 0}
    const query = vi.fn(async () => {
        const flow = {
            id: flowId,
            name: "Send message",
            updatedAt: "2025-01-01T00:00:00Z",
            project: {id: "gid://sagittarius/NamespaceProject/2"},
            type: {id: "gid://sagittarius/FlowType/6"},
            startingNodeId: nodeId,
            nodes: {nodes: [{
                id: nodeId,
                functionDefinition: definition,
                parameters: {nodes: [{value: {__typename: "LiteralValue", value: saved.value}}]},
            }]},
        }
        return {data: {namespace: {project: {flows: {nodes: [flow]}}}}}
    })
    const mutate = vi.fn(async ({variables}: {variables: NamespacesProjectsFlowsUpdateInput}) => {
        if (rejectFirstSave && saved.attempts++ === 0) {
            return {data: {namespacesProjectsFlowsUpdate: {flow: null, errors: [{errorCode: "INVALID"}]}}}
        }
        const node = variables.flowInput.nodes?.find(node => node.id === nodeId)
        saved.value = node?.parameters?.[0]?.value?.literalValue?.value
        return {data: {namespacesProjectsFlowsUpdate: {flow: {id: flowId}, errors: []}}}
    })
    return {query, mutate}
}

const openFlow = async (client: ReturnType<typeof createClient>) => {
    vi.mocked(useParams).mockReturnValue({namespaceId: "1", projectId: "2", flowId: "3"})
    const serviceRef = createRef<FlowService>()
    const createService = (store: ConstructorParameters<typeof FlowService>[1]) =>
        new FlowService(client as unknown as GraphqlClient, store)

    const Wrapper = ({children}: React.PropsWithChildren) => {
        const flow = useReactiveArrayService<FlowView, FlowService>(createService)
        useImperativeHandle(serviceRef, () => flow[1], [flow])
        return <ContextStoreProvider services={[flow]}>
            <ReactFlowProvider>{children}</ReactFlowProvider>
        </ContextStoreProvider>
    }

    const {unmount} = renderWithProviders(<FlowPanelLayoutComponent/>, {wrapper: Wrapper})
    await screen.findByText("Send message")
    const service = serviceRef.current!
    const parameter = () => service.getNodeById(flowId, nodeId)?.parameters?.nodes?.[0]?.value
    const edit = async () => {
        // Keep the one-minute autosave out of manual save tests.
        vi.useFakeTimers()
        await act(() => service.setParameterValue(flowId, nodeId, 0, {
            __typename: "LiteralValue", value: "edited",
        }, definition))
        vi.useRealTimers()
    }
    const save = () => act(async () => {
        fireEvent.click(screen.getByRole("button", {name: "Unsaved. Save now"}))
    })
    return {parameter, edit, save, unmount}
}

afterEach(() => {
    vi.useRealTimers()
})

describe("Flow builder parameter edits", () => {
    it("reopens the flow with the saved literal in a fresh store", async () => {
        const client = createClient()
        const editor = await openFlow(client)
        expect(editor.parameter()).toMatchObject({value: "original"})
        await editor.edit()
        expect(client.mutate).not.toHaveBeenCalled()
        await editor.save()

        expect(await screen.findByText("Synced")).toBeInTheDocument()
        expect(client.mutate).toHaveBeenCalledWith({
            mutation: flowUpdate,
            variables: expect.objectContaining({flowId}),
        })
        editor.unmount()

        const reopened = await openFlow(client)
        expect(reopened.parameter()).toEqual({__typename: "LiteralValue", value: "edited"})
        expect(screen.getByText("Synced")).toBeInTheDocument()
    })

    it("keeps the edit available for retry after a rejected update", async () => {
        const client = createClient(true)
        const editor = await openFlow(client)
        await editor.edit()
        await editor.save()

        expect(screen.getByRole("button", {name: "Unsaved. Save now"})).toBeEnabled()
        expect(editor.parameter()).toMatchObject({value: "edited"})
        await editor.save()

        expect(await screen.findByText("Synced")).toBeInTheDocument()
        expect(client.mutate).toHaveBeenCalledTimes(2)
        expect(client.mutate.mock.calls[1]).toEqual(client.mutate.mock.calls[0])
        editor.unmount()
        expect((await openFlow(client)).parameter()).toMatchObject({value: "edited"})
    })
})
