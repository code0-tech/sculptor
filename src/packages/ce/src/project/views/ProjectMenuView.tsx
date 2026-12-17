"use client"

import React from "react";
import {
    Avatar,
    Button,
    Flex, getSize,
    hashToColor,
    Menu,
    MenuContent,
    MenuItem,
    MenuLabel,
    MenuPortal,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger, Spacing,
    Text,
    useService,
    useStore
} from "@code0-tech/pictor";
import {
    IconArrowLeft,
    IconCheck,
    IconChevronDown,
    IconChevronRight,
    IconSettings,
    IconSwitch
} from "@tabler/icons-react";
import Link from "next/link";
import {useParams} from "next/navigation";
import {Namespace, NamespaceProject} from "@code0-tech/sagittarius-graphql-types";
import {ProjectService} from "@edition/project/services/Project.service";

export const ProjectMenuView: React.FC<{backToProject?: boolean}> = ({backToProject}) => {

    const params = useParams()
    const projectService = useService(ProjectService)
    const projectStore: {payload: NamespaceProject}[] = useStore(ProjectService)

    const namespaceIndex = Number(params.namespaceId)
    const projectIndex = Number(params.projectId)
    const namespaceId: Namespace['id'] = `gid://sagittarius/Namespace/${namespaceIndex}`
    const projectId: NamespaceProject['id'] = `gid://sagittarius/NamespaceProject/${projectIndex}`

    const projects = React.useMemo(
        () => projectStore.map(entry => entry.payload).filter(entry => entry.namespace?.id === namespaceId),
        [projectStore, namespaceId]
    )

    React.useEffect(() => {
        if (!projects.length) projectService.values({namespaceId})
    }, [projects.length, namespaceId, projectService])

    const name = projects.find(project => project.id === projectId)?.name ?? ""

    return <>
        <Link href={backToProject ? `/namespace/${namespaceIndex}/project/${projectIndex}` : `/namespace/${namespaceIndex}`}
              prefetch={!backToProject} style={{display: "contents"}}>
            <Button style={{borderRadius: "50rem"}} paddingSize={"xxs"} w={"100%"} variant={"none"} justify={"flex-start"}>
                <IconArrowLeft size={13}/>
                <Text>
                    {backToProject ? "Back to project" : "Go back to workspace"}
                </Text>
            </Button>
        </Link>
        <Spacing spacing={"xxs"}/>
        <Menu>
            <MenuTrigger asChild>
                <Button paddingSize={"xxs"} style={{padding: getSize("xs"), borderRadius: "50rem"}} w={"100%"}
                        variant={"none"} justify={"flex-start"}>
                    <Avatar identifier={name} color={hashToColor(name, 0, 180)} size={16}/>
                    <Flex align={"flex-start"} style={{flexDirection: "column", minWidth: 0}}>
                        <Text>
                            {name}
                        </Text>
                    </Flex>
                    <Flex align={"center"} justify={"center"} style={{marginLeft: "auto"}}>
                        <IconChevronDown size={16}/>
                    </Flex>
                </Button>
            </MenuTrigger>
            <MenuPortal>
                <MenuContent sideOffset={8} w={"var(--radix-popper-anchor-width)"}>
                    <MenuLabel>
                        Project
                    </MenuLabel>
                    <Link href={`/namespace/${namespaceIndex}/project/${projectIndex}/settings`} prefetch
                          style={{display: "contents"}}>
                        <MenuItem>
                            <IconSettings size={16}/>
                            Settings
                        </MenuItem>
                    </Link>
                    <Link href={`/namespace/${namespaceIndex}/project/${projectIndex}/settings?tab=servers`} prefetch
                          style={{display: "contents"}}>
                        <MenuItem>
                            <IconSettings color={"transparent"} size={16}/>
                            Servers
                        </MenuItem>
                    </Link>
                    <MenuSeparator/>
                    <MenuSub>
                        <MenuSubTrigger>
                            <IconSwitch size={16}/>
                            <Flex align={"center"} justify={"space-between"} w={"100%"}>
                                Switch Project
                                <IconChevronRight size={16}/>
                            </Flex>
                        </MenuSubTrigger>
                        <MenuSubContent sideOffset={8} alignOffset={-4}>
                            {projects.map(entry => {
                                const number = entry.id?.match(/NamespaceProject\/(\d+)$/)?.[1]
                                const entryName = entry.name ?? ""
                                return <Link key={entry.id} href={`/namespace/${namespaceIndex}/project/${number}`}
                                             prefetch style={{display: "contents"}}>
                                    <MenuItem>
                                        <Avatar identifier={entryName} color={hashToColor(entryName, 0, 180)}
                                                size={16}/>
                                        <Flex align={"center"} justify={"space-between"} w={"100%"}
                                              style={{gap: "0.7rem"}}>
                                            {entryName}
                                            <IconCheck size={16}
                                                       color={entry.id === projectId ? undefined : "transparent"}/>
                                        </Flex>
                                    </MenuItem>
                                </Link>
                            })}
                        </MenuSubContent>
                    </MenuSub>
                </MenuContent>
            </MenuPortal>
        </Menu>
    </>
}
