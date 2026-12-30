import React from "react";
import {useParams} from "next/navigation";
import {
    ExecutionError,
    ExecutionParameterResult,
    ExecutionResult,
    Flow,
    FunctionDefinition,
    Maybe,
    Namespace,
    NamespaceProject,
    NodeExecutionSuccess,
    NodeFunction,
    ParameterDefinition,
    SubFlowFunctionResult
} from "@code0-tech/sagittarius-graphql-types";
import {
    Button,
    ButtonGroup,
    Card,
    Flex,
    Gantt,
    getRelativeValue,
    hashToColor,
    Icon,
    IconString,
    JsonView,
    Menu,
    MenuContent,
    MenuItem,
    MenuPortal,
    MenuTrigger,
    ScrollArea,
    ScrollAreaScrollbar,
    ScrollAreaThumb,
    ScrollAreaViewport,
    Spacing,
    Text,
    Tooltip,
    TooltipContent,
    TooltipPortal,
    TooltipTrigger,
    useService,
    useStore,
    withAlpha
} from "@code0-tech/pictor";
import {FlowResultFilesComponent} from "@edition/flow/components/FlowResultFilesComponent"
import {FlowUnreturnedFilesComponent} from "@edition/flow/components/FlowUnreturnedFilesComponent"
import {StorageFilePreviewComponent} from "@edition/storageobject/components/StorageFilePreviewComponent"
import type {WorkflowFile} from "@edition/storageobject/services/StorageObject.types"
import {FlowService} from "@edition/flow/services/Flow.service";
import {IconPlayerPlayFilled, IconPlus} from "@tabler/icons-react";
import {
    FileTabs,
    FileTabsContent,
    FileTabsList,
    FileTabsTrigger
} from "@code0-tech/pictor/dist/components/file-tabs/FileTabs";
import {Layout} from "@code0-tech/pictor/dist/components/layout/Layout";
import {GanttItem} from "@code0-tech/pictor/dist/components/gantt/GanttItem";
import {FALLBACK_FLOW_TYPE_NAME, FALLBACK_FUNCTION_NAME} from "@core/util/fallback-translations";
import {FunctionService} from "@edition/function/services/Function.service";
import {ProjectService} from "@edition/project/services/Project.service";
import Link from "next/link";
import {FlowTypeService} from "@edition/flowtype/services/FlowType.service";
import {formatDistanceToNow} from "date-fns";
import {useFlowExecutionStore} from "@edition/flow/hooks/Flow.execution.hook";
import {IconLoader2} from "@tabler/icons-react";
import {motion} from "framer-motion";
import {LineWobble} from 'ldrs/react'
import 'ldrs/react/LineWobble.css'

export interface NodeGanttItem extends GanttItem {
    data?: {
        displayMessage: string
        color: string
        duration: number
        payload?: Maybe<NodeFunction> | Maybe<FunctionDefinition> | Maybe<Flow>
        displayIcon?: Maybe<FunctionDefinition['displayIcon']>
        input?: ExecutionParameterResult[] | object
        success?: Maybe<NodeExecutionSuccess>
        subFlow?: Maybe<SubFlowFunctionResult>
        error?: Maybe<ExecutionError>
    }
}

interface SubFlowProducer {
    subFlow: SubFlowFunctionResult
    displayIcon: FunctionDefinition['displayIcon'] | undefined
}

export const FlowExecutionResultView: React.FC = () => {

    const params = useParams()
    const flowService = useService(FlowService)
    const flowStore = useStore(FlowService)
    const functionService = useService(FunctionService)
    const functionStore = useStore(FunctionService)
    const flowTypeService = useService(FlowTypeService)
    const flowTypeStore = useStore(FlowTypeService)
    const projectService = useService(ProjectService)
    const projectStore = useStore(ProjectService)

    const activeTab = useFlowExecutionStore(state => state.selectedExecutionId)
    const setActiveTab = useFlowExecutionStore(state => state.setSelectedExecutionId)
    const [openGanttItemId, setOpenGanttItemId] = React.useState<string>()
    const [hoveredGanttItemId, setHoveredGanttItemId] = React.useState<string>()
    const [openFile, setOpenFile] = React.useState<WorkflowFile>()
    const closeFile = React.useCallback(() => setOpenFile(undefined), [])
    const previousPendingRef = React.useRef<string[]>([])

    const namespaceIndex = params.namespaceId as any as number
    const projectIndex = params.projectId as any as number
    const flowIndex = params.flowId as any as number
    const flowId: Flow['id'] = `gid://sagittarius/Flow/${flowIndex}`
    const namespaceId: Namespace['id'] = `gid://sagittarius/Namespace/${namespaceIndex}`
    const projectId: NamespaceProject['id'] = `gid://sagittarius/NamespaceProject/${projectIndex}`

    const flow = React.useMemo(
        () => flowService.getById(flowId, {
            namespaceId,
            projectId
        }),
        [flowStore, namespaceId, projectId, flowId]
    )

    const project = React.useMemo(
        () => projectService.getById(projectId, {namespaceId}),
        [projectId, projectStore]
    )

    const flowTypes = React.useMemo(
        () => flowTypeService.values({
            namespaceId,
            projectId,
            runtimeId: project?.primaryRuntime?.id
        }),
        [project, flowTypeStore]
    )

    const functions = React.useMemo(
        () => functionService.values({
            namespaceId,
            projectId,
            runtimeId: project?.primaryRuntime?.id
        }),
        [project, functionStore]
    )

    const flowExecutionResults = React.useMemo(
        () => [...(flow?.executionResults?.nodes ?? [])].sort((a, b) => Number(b?.startedAt) - Number(a?.startedAt)),
        [flow?.executionResults?.nodes]
    )

    const executions = useFlowExecutionStore(s => s.executions)

    const pendingExecutions = React.useMemo(
        () => executions.filter(execution => execution.flowId === flowId),
        [executions, flowId]
    )

    React.useEffect(() => {
        const currentIds = pendingExecutions.map(execution => execution.executionIdentifier)
        const newlyAdded = currentIds.find(id => !previousPendingRef.current.includes(id))
        previousPendingRef.current = currentIds
        if (newlyAdded) return setActiveTab(newlyAdded)
        if (currentIds.includes(activeTab ?? "") || flowExecutionResults.some(result => result?.id === activeTab)) return
        const completed = activeTab ? flowExecutionResults.find(result =>
            (result as {executionIdentifier?: string} | null)?.executionIdentifier === activeTab) : undefined
        setActiveTab(completed?.id ?? currentIds.at(-1) ?? flowExecutionResults[0]?.id ?? undefined)
    }, [pendingExecutions, flowExecutionResults, activeTab, setActiveTab])

    React.useEffect(() => () => setActiveTab(undefined), [setActiveTab])

    const ganttItems = React.useMemo<Map<ExecutionResult['id'], NodeGanttItem[]>>(
        () => {
            return new Map<ExecutionResult["id"], NodeGanttItem[]>(flowExecutionResults.map((result): [ExecutionResult["id"], NodeGanttItem[]] => {

                const duration = (result?.finishedAt ?? 0) - (result?.startedAt ?? 0)

                const subFlowProducers = new Map((result?.nodeResults?.nodes ?? [])
                    .map(nodeResult => ({
                        subFlow: nodeResult?.success?.__typename === "SubFlowFunctionResult" ? nodeResult.success : undefined,
                        displayIcon: functions.find(f => f.id === (nodeResult?.functionDefinition?.id ?? nodeResult?.nodeFunction?.functionDefinition?.id))?.displayIcon
                    }))
                    .filter((producer): producer is SubFlowProducer => !!producer.subFlow?.subflowIdentifier)
                    .map((producer): [string, SubFlowProducer] => [producer.subFlow.subflowIdentifier as string, producer]))

                return [result?.id, [
                    {
                        id: result?.id as string,
                        type: "trigger",
                        start: 0,
                        end: Math.max(duration, 1),
                        data: {
                            displayMessage: flowTypes.find(fT => fT.id === flow?.type?.id)?.names?.[0].content ?? FALLBACK_FLOW_TYPE_NAME,
                            color: hashToColor(result?.flow?.name ?? ""),
                            duration: duration,
                            payload: {
                                ...flow,
                                type: flowTypes.find(fT => fT.id === flow?.type?.id)
                            },
                            success: {__typename: "RawValue", value: result?.success},
                            input: result?.input,
                            error: result?.error,
                        }
                    },
                    ...(result?.nodeResults?.nodes?.map?.(nodeResult => {

                        const nodeStart = (nodeResult?.startedAt ?? 0) - (result?.startedAt ?? 0)
                        const nodeDuration = (nodeResult?.finishedAt ?? 0) - (nodeResult?.startedAt ?? 0)
                        const producer = nodeResult?.subFlowIdentifier ? subFlowProducers.get(nodeResult.subFlowIdentifier) : undefined
                        const subFlow = producer?.subFlow
                        const subFlowLabel = subFlow?.name
                            ?? (nodeResult?.success?.__typename === "SubFlowFunctionResult" ? nodeResult.success.name : undefined)
                            ?? nodeResult?.subFlowIdentifier

                        if (nodeResult?.functionDefinition) {
                            const funktion = functions.find(f => f.id === nodeResult?.functionDefinition?.id)

                            return {
                                id: nodeResult?.id as string,
                                type: "function",
                                start: nodeStart,
                                end: nodeStart + Math.max(nodeDuration, 1),
                                data: {
                                    displayMessage: funktion?.names?.[0].content ?? subFlowLabel ?? FALLBACK_FUNCTION_NAME,
                                    color: hashToColor(funktion?.identifier ?? nodeResult?.subFlowIdentifier ?? ""),
                                    duration: nodeDuration,
                                    payload: funktion,
                                    displayIcon: funktion?.displayIcon ?? producer?.displayIcon,
                                    success: nodeResult?.success,
                                    subFlow: subFlow,
                                    input: nodeResult?.parameterResults ?? [],
                                    error: nodeResult?.error,
                                }
                            }
                        }

                        const node = flow?.nodes?.nodes?.find(n => n?.id === nodeResult?.nodeFunction?.id)
                        const funktion = functions.find(f => f.id === nodeResult?.nodeFunction?.functionDefinition?.id)

                        return {
                            id: nodeResult?.id as string,
                            type: "node",
                            start: nodeStart,
                            end: nodeStart + Math.max(nodeDuration, 1),
                            data: {
                                displayMessage: funktion?.names?.[0].content ?? subFlowLabel ?? FALLBACK_FUNCTION_NAME,
                                color: hashToColor(nodeResult?.nodeFunction?.id ?? nodeResult?.subFlowIdentifier ?? ""),
                                duration: nodeDuration,
                                payload: {
                                    ...node,
                                    functionDefinition: funktion
                                },
                                displayIcon: funktion?.displayIcon ?? producer?.displayIcon,
                                success: nodeResult?.success,
                                subFlow: subFlow,
                                input: nodeResult?.parameterResults ?? [],
                                error: nodeResult?.error,
                            }
                        }
                    }) ?? [])
                ]]
            }))
        },
        [flowExecutionResults, flowTypes, flow, functions]
    )

    return <>
        <FileTabs
            value={activeTab ?? flowExecutionResults[0]?.id ?? ""}
            onValueChange={(value) => {
                setActiveTab(value)
            }}
        >
            <Layout showLayoutSplitter={false} layoutGap={"0"} topContent={<FileTabsList
                controls={
                    ganttItems.size > 0 ? (
                        <Menu>
                            <MenuTrigger asChild>
                                <Button variant="none" paddingSize={"xxs"} color="primary">
                                    <IconPlus size={12}/>
                                </Button>
                            </MenuTrigger>
                            <MenuPortal>
                                <MenuContent align="start" sideOffset={8}>
                                    {flowExecutionResults.map(result => {
                                        return <MenuItem key={result?.id} onSelect={() => {
                                            setActiveTab(result?.id!)
                                        }}>
                                            <Text size={"sm"}>
                                                {result?.id}
                                            </Text>
                                        </MenuItem>
                                    })}
                                </MenuContent>
                            </MenuPortal>
                        </Menu>
                    ) : null
                }
            >
                <ScrollArea w={"100%"} type={"scroll"}>
                    <ScrollAreaViewport>
                        <Flex align={"center"} style={{gap: "0.422rem"}}>
                            {pendingExecutions.map(execution => (
                                <FileTabsTrigger value={execution.executionIdentifier}
                                                 key={execution.executionIdentifier}>
                                    <Flex align={"center"} style={{gap: "0.35rem"}}>
                                        <motion.div style={{display: "flex"}}
                                                    animate={{rotate: 360}}
                                                    transition={{
                                                        duration: 1,
                                                        ease: "linear",
                                                        repeat: Infinity
                                                    }}>
                                            <IconLoader2 size={13}/>
                                        </motion.div>
                                        <Text size={"sm"}>
                                            Executing...
                                        </Text>
                                    </Flex>
                                </FileTabsTrigger>
                            ))}
                            {Array.from(ganttItems).map(([id]) => {

                                const execution = flowExecutionResults.find(execution => execution?.id === id)

                                return <FileTabsTrigger value={id!}
                                                        key={id!}>
                                    <Flex align={"center"} style={{gap: "0.35rem"}}>
                                        <IconPlayerPlayFilled size={13} color={hashToColor(id ?? "")}/>
                                        <Text size={"sm"}>
                                            #{id?.match(/\/ExecutionResult\/(\d+)(?:\/|$)/)?.[1]}
                                        </Text>
                                        <Text size={"sm"} hierarchy={"tertiary"}>
                                            {formatDistanceToNow(execution?.createdAt ?? "")}
                                        </Text>
                                    </Flex>
                                </FileTabsTrigger>
                            })}
                        </Flex>
                    </ScrollAreaViewport>
                    <ScrollAreaScrollbar orientation={"horizontal"}>
                        <ScrollAreaThumb/>
                    </ScrollAreaScrollbar>
                </ScrollArea>
            </FileTabsList>}>
                <>
                    {pendingExecutions.map(execution => (
                        <FileTabsContent h={"100%"}
                                         p={"0"}
                                         value={execution.executionIdentifier}
                                         key={execution.executionIdentifier}>
                            <Flex align={"center"} justify={"center"} h={"100%"}
                                  style={{textAlign: "center", flexDirection: "column"}}>
                                <LineWobble
                                    size="200"
                                    stroke="5"
                                    bgOpacity="0.5"
                                    speed="2"
                                    color="rgba(255, 255, 255, 0.15)"
                                />
                                <Spacing spacing={"xl"}/>
                                <Text size={"md"}>
                                    Executing flow
                                </Text>
                                <Spacing spacing={"xs"}/>
                                <Text hierarchy={"tertiary"} style={{
                                    margin: "0 35%",
                                    textAlign: "center"
                                }}>
                                    We are running your flow. This may take a few moments to load every data object.
                                </Text>
                            </Flex>
                        </FileTabsContent>
                    ))}
                    {
                        ganttItems.size > 0 ? Array.from(ganttItems)?.map(([id, items]) => {
                            const execution = flowExecutionResults.find(result => result?.id === id)
                            return <FileTabsContent h={"100%"}
                                                    p={"0"}
                                                    value={id!}
                                                    key={id}>
                                <Gantt step={0.15} stepWidth={"50px"} rowHeight={"50px"} items={items} start={0}>
                                    {(item) => {

                                        if (item.type === "group") {
                                            return <Flex align={"center"} justify={"start"} w={"100%"} h={"100%"}
                                                         style={{cursor: "pointer"}}
                                                         onClick={() => {
                                                             const element = document.getElementById(`group-target-${item.data.displayMessage}`)
                                                             element?.scrollIntoView({behavior: "smooth"})
                                                         }}>
                                                <Card color={"secondary"}
                                                      paddingSize={"xs"}
                                                      p={"0"}
                                                      h={"31px"}
                                                      style={{
                                                          background: "transparent",
                                                          backgroundImage: `repeating-linear-gradient(45deg, transparent, transparent 2px, ${withAlpha(item.data.color, 0.25)} 4px, ${withAlpha(item.data.color, 0.25)} 4px)`
                                                      }}
                                                      w={"100%"}>
                                                    <></>
                                                </Card>
                                            </Flex>
                                        } else {

                                            const displayIcon = (item.type === "trigger" ? item?.data?.payload?.type?.displayIcon : item?.data?.displayIcon) as IconString

                                            return <Menu key={item.id}
                                                        modal={false}
                                                        open={openGanttItemId === item.id}
                                                        onOpenChange={(open) => setOpenGanttItemId(open ? item.id : undefined)}>
                                                <Tooltip delayDuration={0}
                                                         open={hoveredGanttItemId === item.id && openGanttItemId !== item.id}
                                                         onOpenChange={(open) => setHoveredGanttItemId(open ? item.id : undefined)}>
                                                    <TooltipTrigger asChild>
                                                        <MenuTrigger asChild>
                                                            <Flex align={"center"} justify={"start"} w={"100%"} h={"100%"}
                                                                  style={{cursor: "pointer"}}>
                                                                <Card color={item.data.error ? "error" : "primary"}
                                                                      className={`d-flow-node`}
                                                                      paddingSize={"xs"}
                                                                      py={"0.35"}
                                                                      w={"100%"}>
                                                                    <Flex align={"center"} w={"100%"} pos={"relative"}
                                                                          justify={"space-between"}
                                                                          style={{
                                                                              gap: "0.35rem",
                                                                              textWrap: "nowrap",
                                                                              overflow: "hidden"
                                                                          }}>
                                                                        <Flex align={"center"} maw={"75%"} pos={"relative"}
                                                                              justify={"start"}
                                                                              style={{gap: "0.7rem"}}>
                                                                            <Icon icon={displayIcon} size={16}
                                                                                  color={hashToColor(item?.data?.payload?.id ?? "")}/>
                                                                            <Text size={"md"}
                                                                                  ta={"left"}
                                                                                  style={{
                                                                                      overflow: "hidden",
                                                                                      position: "relative"
                                                                                  }}>
                                                                                {item.data.displayMessage}
                                                                            </Text>
                                                                        </Flex>
                                                                        <Text size={"xs"} hierarchy={"tertiary"}>
                                                                            {getRelativeValue(item.data?.duration ?? item.end - item.start)}
                                                                        </Text>
                                                                    </Flex>
                                                                </Card>
                                                            </Flex>
                                                        </MenuTrigger>
                                                    </TooltipTrigger>
                                                    <TooltipPortal>
                                                        <TooltipContent side={"right"} align={"center"} sideOffset={8}>
                                                            <Text size={"sm"}>
                                                                Click to open
                                                            </Text>
                                                        </TooltipContent>
                                                    </TooltipPortal>
                                                </Tooltip>
                                                <MenuPortal>
                                                    <MenuContent sideOffset={0} align={"start"}
                                                                 maw={"300px"}
                                                                 mah={"var(--radix-popper-available-height)"}>
                                                        <Flex align={"center"} justify={"space-between"}
                                                              style={{gap: "0.7rem"}}>
                                                            <Flex align={"center"} style={{gap: "0.35rem"}}>
                                                                <Icon icon={displayIcon} size={16}
                                                                      color={hashToColor(item?.data?.payload?.id ?? "")}/>
                                                                <Text size={"md"}
                                                                      ta={"left"}
                                                                      style={{
                                                                          overflow: "hidden",
                                                                          position: "relative"
                                                                      }}>
                                                                    {item?.data?.displayMessage}
                                                                </Text>
                                                            </Flex>
                                                            <Text size={"sm"} hierarchy={"tertiary"}>
                                                                {getRelativeValue(item.data?.duration ?? item.end - item.start)}
                                                            </Text>
                                                        </Flex>
                                                        <Spacing spacing={"xs"}/>

                                                        <>
                                                            <Text size={"md"}>
                                                                {item.type === "node" || item.type === "function" ? "Parameters" : "Input"}
                                                            </Text>
                                                            {item.type === "node" || item.type === "function" ? item.data.input?.map((input: ExecutionParameterResult, index: number) => {

                                                                const parameter: ParameterDefinition = item.type === "function"
                                                                    ? item?.data?.payload?.parameterDefinitions?.nodes?.[index]
                                                                    : item?.data?.payload?.functionDefinition?.parameterDefinitions?.nodes?.[index]

                                                                return <div key={input.id}>
                                                                    <Text size={"sm"}
                                                                          hierarchy={"tertiary"}>
                                                                        {parameter?.names?.[0]?.content}
                                                                    </Text>
                                                                    <JsonView collapsed  value={input.value ?? input.subFlowFunctionResult ?? {}}/>
                                                                    <FlowResultFilesComponent value={input.value} onOpen={setOpenFile}/>
                                                                </div>

                                                            }) : item.type === "trigger" ? (
                                                                <>
                                                                    <JsonView collapsed  value={item.data.input ?? {}}/>
                                                                    <FlowResultFilesComponent value={item.data.input} onOpen={setOpenFile}/>
                                                                </>
                                                            ) : null}
                                                        </>

                                                        <Spacing spacing={"xs"}/>
                                                        {
                                                            item.data.error ? (
                                                                <>
                                                                    <Text size={"md"}>
                                                                        Error
                                                                    </Text>
                                                                    <JsonView collapsed  value={item.data.error ?? {}}/>
                                                                </>
                                                                ) : (
                                                                <div>
                                                                    <Text size={"md"}>
                                                                        {item.data.success?.__typename === "SubFlowFunctionResult" ? "Sub flow function" : "Result"}
                                                                    </Text>
                                                                    {item.data.success?.__typename === "SubFlowFunctionResult" ? (
                                                                        <>
                                                                            <Text size={"sm"} hierarchy={"tertiary"}>
                                                                                {item.data.success.name ?? item.data.success.subflowIdentifier}
                                                                            </Text>
                                                                            <JsonView collapsed value={{
                                                                                description: item.data.success.description,
                                                                                inputSchema: item.data.success.inputSchema,
                                                                                outputSchema: item.data.success.outputSchema
                                                                            }}/>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <JsonView collapsed  value={item.data.success?.value ?? {}}/>
                                                                            <FlowResultFilesComponent value={item.data.success?.value} onOpen={setOpenFile}/>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            )
                                                        }
                                                        {item.type === "trigger" && execution && <FlowUnreturnedFilesComponent
                                                            execution={execution} onOpen={setOpenFile}/>}
                                                    </MenuContent>
                                                </MenuPortal>
                                            </Menu>
                                        }
                                    }}
                                </Gantt>
                            </FileTabsContent>
                        }) : pendingExecutions.length > 0 ? null : (
                            <Flex align={"center"} justify={"center"} h={"100%"}
                                  style={{textAlign: "center", flexDirection: "column"}}>
                                <Flex align={"center"} justify={"center"}
                                      style={{textAlign: "center", flexDirection: "column"}}>
                                    <Text size={"lg"} hierarchy={"primary"}>
                                        No execution results available
                                    </Text>
                                    <Spacing spacing={"xl"}/>
                                    <Text>
                                        To see the execution results, you need to execute the flow at least once. <br/>
                                        Once you have execution results, they will be displayed here in a Gantt chart.
                                    </Text>
                                    <Spacing spacing={"xl"}/>
                                    <ButtonGroup>
                                        <Link href={"https://docs.codezero.build/"}>
                                            <Button paddingSize={"xxs"} color={"tertiary"} variant={"none"}>
                                                Learn how to execute flows
                                            </Button>
                                        </Link>
                                        <Button paddingSize={"xxs"} color={"tertiary"} variant={"none"} disabled>
                                            Manually execute flow
                                        </Button>
                                    </ButtonGroup>
                                </Flex>
                            </Flex>
                        )
                    }
                </>
            </Layout>

        </FileTabs>
        {openFile && <StorageFilePreviewComponent key={openFile.id} file={openFile} onClose={closeFile}/>}
    </>

}