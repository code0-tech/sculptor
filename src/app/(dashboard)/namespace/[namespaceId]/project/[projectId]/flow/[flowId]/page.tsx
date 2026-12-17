"use client"

import {Button, Flex,} from "@code0-tech/pictor";
import React from "react";
import {IconPencilFilled, IconPlayerPlayFilled} from "@tabler/icons-react";
import {useParams, useSearchParams} from "next/navigation";
import {Flow, Namespace, NamespaceProject} from "@code0-tech/sagittarius-graphql-types";
import {FlowBuilderComponent} from "@edition/flow/components/builder/FlowBuilderComponent";
import {FunctionFilesComponent} from "@edition/function/components/files/FunctionFilesComponent";
import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup
} from "@code0-tech/pictor/dist/components/resizable/Resizable";
import {Layout} from "@code0-tech/pictor/dist/components/layout/Layout";
import {FlowExecutionResultView} from "@edition/flow/views/FlowExecutionResultView";
import {FlowExecutionWatcherComponent} from "@edition/flow/components/FlowExecutionWatcherComponent";
import {FlowExecutionAnimationView} from "@edition/flow/views/FlowExecutionAnimationView";
import {useFlowViewStore} from "@edition/flow/hooks/Flow.view.hook";
import {useHotkeys} from "react-hotkeys-hook";
import {Node, useReactFlow} from "@xyflow/react";
import {setSelectedFunctionNode} from "@edition/function/hooks/FunctionNode.selected.hook";

export default function Page() {

    const params = useParams()

    const namespaceIndex = params.namespaceId as any as number
    const namespaceId: Namespace['id'] = `gid://sagittarius/Namespace/${namespaceIndex}`
    const projectIndex = params.projectId as any as number
    const projectId: NamespaceProject['id'] = `gid://sagittarius/NamespaceProject/${projectIndex}`
    const flowIndex = params.flowId as any as number
    const flowId: Flow['id'] = `gid://sagittarius/Flow/${flowIndex}`

    const requestedTab = useSearchParams().get("tab")
    const setTab = useFlowViewStore(s => s.setTab)
    const tab = useFlowViewStore(s => s.tab)
    const toggleTab = useFlowViewStore(s => s.toggleTab)
    const setSelectNode = useFlowViewStore(s => s.setSelectNode)
    const reactFlow = useReactFlow()

    React.useEffect(() => {
        if (requestedTab === "execution") setTab("execution")
    }, [flowId, requestedTab, setTab])

    useHotkeys('shift+1', (keyboardEvent) => {
        toggleTab("file")
        keyboardEvent.stopPropagation()
        keyboardEvent.preventDefault()
    }, [])

    useHotkeys('shift+2', (keyboardEvent) => {
        toggleTab("execution")
        keyboardEvent.stopPropagation()
        keyboardEvent.preventDefault()
    }, [])

    React.useEffect(() => {
        setSelectNode(() => {
            const nodes = reactFlow.getNodes()
            if (nodes.some(node => node.selected)) return

            const node = nodes.find(node => node.data.nodeId === node.id) ?? nodes[0]
            if (!node) return

            setSelectedFunctionNode(node.id, reactFlow)
        })

        return () => setSelectNode(undefined)
    }, [setSelectNode, reactFlow])

    React.useEffect(() => {

        const localSelectedNode = reactFlow.getNodes().filter((node) => node.selected)[0] as Node | undefined
        if (!localSelectedNode) return
        setTimeout(() => {
            reactFlow.fitView({
                nodes: [{id: localSelectedNode.id}],
                maxZoom: reactFlow.getZoom(),
                minZoom: 1,
            });
        }, 100)
    }, [tab, reactFlow])

    return <ResizablePanel id={"2"}>
        <FlowExecutionWatcherComponent flowId={flowId}/>
        <FlowExecutionAnimationView/>
        <Layout layoutGap={16} showLayoutSplitter={false} rightContent={
            <Flex data-qa-selector={"flow-builder-tabs"} style={{flexDirection: "column", gap: "0.7rem"}}>
                <Button aria-label="Edit step" title="Edit step" aria-selected={tab === "file"}
                        onClick={() => toggleTab("file")} variant={"none"}
                        p={0.5}>
                    <IconPencilFilled color={"#fff"} size={16}/>
                </Button>
                <Button aria-label="Executions" title="Executions" aria-selected={tab === "execution"}
                        onClick={() => toggleTab("execution")}
                        variant={"none"}
                        p={0.5}>
                    <IconPlayerPlayFilled color={"#fff"} size={16}/>
                </Button>
            </Flex>
        }>
            <ResizablePanelGroup orientation={"horizontal"} key={flowIndex}>
                <ResizablePanel id={"2"}>
                    <ResizablePanelGroup orientation={"vertical"}>
                        <ResizablePanel id={"1"} color={"primary"}
                                        style={{borderRadius: "1rem"}}
                        >
                            <FlowBuilderComponent flowId={flowId} namespaceId={namespaceId} projectId={projectId}/>
                        </ResizablePanel>
                        {
                            tab === "execution" && (
                                <>
                                    <ResizableHandle/>
                                    <ResizablePanel id={"2"} color={"primary"}
                                                    style={{borderRadius: "1rem"}}>
                                        <FlowExecutionResultView/>
                                    </ResizablePanel>
                                </>
                            )
                        }
                    </ResizablePanelGroup>
                </ResizablePanel>
                {tab === "file" && (
                    <>
                        <ResizableHandle/>
                        <ResizablePanel id={"3"} defaultSize={"40%"} color={"primary"}
                                        style={{borderRadius: "1rem"}}>
                            <FunctionFilesComponent flowId={flowId} namespaceId={undefined}
                                                    projectId={undefined}/>
                        </ResizablePanel>
                    </>
                )}
            </ResizablePanelGroup>
        </Layout>
    </ResizablePanel>
}