import {createRef, useImperativeHandle} from "react";
import {act, fireEvent, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {ContextStoreProvider, useReactiveArrayService, useService, useStore} from "@code0-tech/pictor";
import type {FunctionDefinition, NamespacesProjectsFlowsUpdateInput} from "@code0-tech/sagittarius-graphql-types";
import {ReactFlowProvider} from "@xyflow/react";
import {useParams} from "next/navigation";
import {afterEach, describe, expect, it, vi} from "vitest";
import type {GraphqlClient} from "@core/util/graphql-client";
import {FlowService} from "@edition/flow/services/Flow.service";
import type {FlowView} from "@edition/flow/services/Flow.view";
import flowUpdate from "@edition/flow/services/mutations/Flow.update.mutation.graphql";
import {FlowTypeService} from "@edition/flowtype/services/FlowType.service";
import {FunctionFileDefaultComponent} from "@edition/function/components/files/FunctionFileDefaultComponent";
import {FunctionService} from "@edition/function/services/Function.service";
import {ModuleService} from "@edition/module/services/Module.service";
import {renderWithProviders} from "@test/utils/renderWithProviders";
import {FlowPanelLayoutComponent} from "@edition/flow/components/panels/FlowPanelLayoutComponent";

// The parameter input is a Slate editor. Slate only handles typing when the
// browser reports beforeinput support and contenteditable state, which jsdom
// lacks. Patch both before Slate loads so typing goes through the editor.
vi.hoisted(() => {
    Object.defineProperty(InputEvent.prototype, "getTargetRanges", {
        configurable: true,
        value: () => [],
    })
    Object.defineProperty(HTMLElement.prototype, "isContentEditable", {
        configurable: true,
        get(this: HTMLElement) {
            return this.closest('[contenteditable]')?.getAttribute("contenteditable") === "true"
        },
    })
})

vi.mock("@code0-tech/pictor/dist/components/toast/Toast", () => ({toast: vi.fn()}))
// Flow validation runs in a web worker, which is not available here.
vi.mock("@edition/flow/components/FlowWorkerProvider", () => ({
    useFlowValidationAction: () => ({execute: async () => [], hydrated: false}),
}))

const flowId = "gid://sagittarius/Flow/3"
const nodeId = "gid://sagittarius/NodeFunction/4"
const definition = {
    id: "gid://sagittarius/FunctionDefinition/5",
    names: [{content: "Send"}],
    parameterDefinitions: {nodes: [{id: "gid://sagittarius/ParameterDefinition/7", names: [{content: "Message"}]}]},
} as FunctionDefinition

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
    const graphqlClient = client as unknown as GraphqlClient

    const Wrapper = ({children}: React.PropsWithChildren) => {
        const flow = useReactiveArrayService<FlowView, FlowService>(store => new FlowService(graphqlClient, store))
        const functions = useReactiveArrayService<FunctionDefinition, FunctionService>(
            store => new FunctionService(graphqlClient, store), [definition])
        const modules = useReactiveArrayService(store => new ModuleService(graphqlClient, store))
        const flowTypes = useReactiveArrayService(store => new FlowTypeService(graphqlClient, store))
        useImperativeHandle(serviceRef, () => flow[1], [flow])
        return <ContextStoreProvider services={[flow, functions, modules, flowTypes]}>
            <ReactFlowProvider>{children}</ReactFlowProvider>
        </ContextStoreProvider>
    }

    // The panel and the parameter file the user edits, once the flow is loaded.
    const Editor = () => {
        const flowService = useService(FlowService)
        useStore(FlowService)
        return <>
            <FlowPanelLayoutComponent/>
            {flowService.getNodeById(flowId, nodeId) && <FunctionFileDefaultComponent flowId={flowId} nodeId={nodeId}/>}
        </>
    }

    const {unmount} = renderWithProviders(<Editor/>, {wrapper: Wrapper})
    await screen.findByText("Send message")
    const service = serviceRef.current!
    const input = await screen.findByRole("textbox")
    const parameter = () => service.getNodeById(flowId, nodeId)?.parameters?.nodes?.[0]?.value
    const edit = async (text: string) => {
        const user = userEvent.setup()
        await user.click(input)
        await user.keyboard("{Control>}a{/Control}")
        // Fake timers keep the one-minute autosave out of manual save tests;
        // advancing them flushes the input's 400 ms debounce. They start after
        // the selection so Slate has already picked it up.
        vi.useFakeTimers({shouldAdvanceTime: true})
        await userEvent.setup({advanceTimers: vi.advanceTimersByTime}).keyboard(text)
        await act(() => vi.advanceTimersByTimeAsync(400))
        vi.useRealTimers()
    }
    const save = () => act(async () => {
        fireEvent.click(screen.getByRole("button", {name: "Unsaved. Save now"}))
    })
    return {input, parameter, edit, save, unmount}
}

afterEach(() => {
    vi.useRealTimers()
})

describe("Flow builder parameter edits", () => {
    it("reopens the flow with the saved literal in a fresh store", async () => {
        const client = createClient()
        const editor = await openFlow(client)
        expect(editor.parameter()).toMatchObject({value: "original"})
        expect(editor.input).toHaveTextContent("original")
        expect(screen.getByText("Synced")).toBeInTheDocument()
        await editor.edit("edited")
        expect(screen.getByRole("button", {name: "Unsaved. Save now"})).toBeEnabled()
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
        expect(reopened.input).toHaveTextContent(/^edited$/)
        expect(screen.getByText("Synced")).toBeInTheDocument()
    })

    it("keeps the edit available for retry after a rejected update", async () => {
        const client = createClient(true)
        const editor = await openFlow(client)
        await editor.edit("edited")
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
