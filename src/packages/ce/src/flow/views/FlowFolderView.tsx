"use client"

import React from "react";
import {
    Button,
    Flex, getSize, Icon,
    Spacing,
    Text,
    Tooltip,
    TooltipArrow,
    TooltipContent,
    TooltipPortal,
    TooltipTrigger,
    useService
} from "@code0-tech/pictor";
import {IconApps, IconArrowsMaximize, IconArrowsMinimize, IconCircleDot, IconPlus} from "@tabler/icons-react";
import {useParams, useRouter} from "next/navigation";
import {Flow, FlowType} from "@code0-tech/sagittarius-graphql-types";
import {FlowService} from "@edition/flow/services/Flow.service";
import {ButtonGroup} from "@code0-tech/pictor/dist/components/button-group/ButtonGroup";
import {FlowCreateDialogComponent} from "@edition/flow/components/FlowCreateDialogComponent";
import {FlowFolderComponent, FlowFolderComponentHandle} from "@edition/flow/components/folder/FlowFolderComponent";
import {FlowDeleteDialogComponent} from "@edition/flow/components/FlowDeleteDialogComponent";
import {
    FlowFolderContextMenuComponentGroupData,
    FlowFolderContextMenuComponentItemData
} from "@edition/flow/components/folder/FlowFolderContextMenuComponent";
import {toast} from "@code0-tech/pictor/dist/components/toast/Toast";
import Link from "next/link";

export const FlowFolderView: React.FC = () => {

    const router = useRouter()
    const params = useParams()
    const flowService = useService(FlowService)

    const namespaceIndex = Number(params.namespaceId)
    const projectIndex = Number(params.projectId)
    const flowId = `gid://sagittarius/Flow/${params.flowId}` as NonNullable<Flow["id"]>
    const ref = React.useRef<FlowFolderComponentHandle>(null)

    const [createDialogOpen, setCreateDialogOpen] = React.useState(false)
    const [flowTypeId, setFlowTypeId] = React.useState<FlowType['id']>(undefined)

    const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
    const [contextData, setContextData] = React.useState<FlowFolderContextMenuComponentGroupData | FlowFolderContextMenuComponentItemData>({
        flow: [],
        name: "",
        type: "folder"
    })

    const deleteFlow = React.useCallback((flow: Flow) => {
        if (!flow?.id) return
        flowService.flowDelete({
            flowId: flow.id!
        }).then(payload => {
            if ((payload?.errors?.length ?? 0) <= 0) {
                toast({title: "Deleted flow", color: "success"})
                router.push(`/namespace/${namespaceIndex}/project/${projectIndex}`)
            }
        })
    }, [flowService, namespaceIndex, projectIndex, router])

    return <>

        <FlowCreateDialogComponent open={createDialogOpen}
                                   onOpenChange={(open) => setCreateDialogOpen(open)}
                                   flowTypeId={flowTypeId}/>

        <FlowDeleteDialogComponent open={deleteDialogOpen}
                                   onOpenChange={(open) => setDeleteDialogOpen(open)}
                                   contextData={contextData}
                                   onDelete={deleteFlow}/>
        <Flex data-qa-selector={"dashboard-flow-explorer"} style={{gap: getSize("sm")}} align={"center"}
              justify={"space-between"}>
            <Text pl={0.7} hierarchy={"tertiary"}>
                Explorer
            </Text>
            <ButtonGroup bg={"transparent"} style={{boxShadow: "none"}} p={0}>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button variant={"none"} paddingSize={"xxs"}
                                onClick={() => ref.current?.openActivePath()}>
                            <IconCircleDot size={13}/>
                        </Button>
                    </TooltipTrigger>
                    <TooltipPortal>
                        <TooltipContent side={"bottom"}>
                            <Text>Open active flow</Text>
                            <TooltipArrow/>
                        </TooltipContent>
                    </TooltipPortal>
                </Tooltip>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button variant={"none"} paddingSize={"xxs"}
                                onClick={() => ref.current?.closeAll()}>
                            <IconArrowsMinimize size={13}/>
                        </Button>
                    </TooltipTrigger>
                    <TooltipPortal>
                        <TooltipContent side={"bottom"}>
                            <Text>Close all</Text>
                            <TooltipArrow/>
                        </TooltipContent>
                    </TooltipPortal>
                </Tooltip>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button paddingSize={"xxs"} variant={"none"}
                                onClick={() => ref.current?.openAll()}>
                            <IconArrowsMaximize size={13}/>
                        </Button>
                    </TooltipTrigger>
                    <TooltipPortal>
                        <TooltipContent side={"bottom"}>
                            <Text>Open all</Text>
                            <TooltipArrow/>
                        </TooltipContent>
                    </TooltipPortal>
                </Tooltip>
            </ButtonGroup>
        </Flex>
        <Spacing spacing={"xxs"}/>
        <Link href={`/namespace/${namespaceIndex}/project/${projectIndex}/module`} style={{width: "100%"}}>
            <Button variant={"none"} w={"100%"} justify={"flex-start"} paddingSize={"xxs"}>
                <IconApps size={13}/>
                <Text size={"md"} hierarchy={"tertiary"}>Integrations</Text>
            </Button>
        </Link>
        <Link href={`/namespace/${namespaceIndex}/project/${projectIndex}/files`} style={{width: "100%"}}>
            <Button variant={"none"} w={"100%"} justify={"flex-start"} paddingSize={"xxs"}>
                <Icon icon="files" size={13}/>
                <Text size={"md"} hierarchy={"tertiary"}>Files</Text>
            </Button>
        </Link>
        <Button data-qa-selector={"dashboard-flow-create"} variant={"none"} w={"100%"} justify={"flex-start"}
                paddingSize={"xxs"} onClick={() => {
            setCreateDialogOpen(true)
            setFlowTypeId(undefined)
        }}>
            <IconPlus size={13}/>
            <Text size={"md"} hierarchy={"tertiary"}>Create workflow</Text>
        </Button>
        <Spacing spacing={"lg"}/>
        <div style={{borderTop: "1px dashed rgba(255,255,255, .1)"}}/>
        <Spacing spacing={"lg"}/>
        <FlowFolderComponent ref={ref} activeFlowId={flowId}
                             onSelect={(flow) => {
                                 const number = flow.id?.match(/Flow\/(\d+)$/)?.[1]
                                 router.push(`/namespace/${namespaceIndex}/project/${projectIndex}/flow/${number}`)
                             }}
                             onCreate={flowTypeId => {
                                 setCreateDialogOpen(true)
                                 setFlowTypeId(flowTypeId)
                             }}
                             onDelete={contextData => {
                                 setDeleteDialogOpen(true)
                                 setContextData(contextData)
                             }}
                             namespaceId={`gid://sagittarius/Namespace/${namespaceIndex}`}
                             projectId={`gid://sagittarius/NamespaceProject/${projectIndex}`}/>
    </>
}