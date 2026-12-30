"use client"

import React from "react"
import {useParams} from "next/navigation"
import {Button, Card, Flex, Icon, ScrollArea, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport, Text} from "@code0-tech/pictor"
import {toast} from "@code0-tech/pictor/dist/components/toast/Toast"
import type {Entry, FileAction, StorageFolderId} from "../services/StorageObject.types"
import {useStorageObjects} from "../hooks/StorageObject.hook"
import {useStorageNavigation} from "../hooks/StorageObject.navigation.hook"
import {useStorageSettled} from "../hooks/StorageObject.settled.hook"
import {StorageObjectGridView} from "../views/StorageObjectGridView"
import {StorageExplorerToolbarComponent} from "../components/StorageExplorerToolbarComponent"
import {StorageObjectDialogView} from "../views/StorageObjectDialogView"
import {StorageObjectPreviewView} from "../views/StorageObjectPreviewView"
import {StorageObjectUploadView} from "../views/StorageObjectUploadView"
import type {Sort} from "../utils/StorageObject.explorerRows.util"
import styles from "./Files.module.scss"

export const StorageObjectOverviewPage: React.FC = () => {
    const params = useParams<{namespaceId: string, projectId: string}>()
    return <Browser key={`${params.namespaceId}/${params.projectId}`}/>
}

const Browser: React.FC = () => {
    const params = useParams<{namespaceId: string, projectId: string}>()
    const {folderId, fileId, invalid, navigate} = useStorageNavigation()
    const projectId = `gid://sagittarius/NamespaceProject/${Number(params.projectId)}` as const
    const {service, data, error, loading, refresh, ready} = useStorageObjects(
        `gid://sagittarius/Namespace/${Number(params.namespaceId)}`, projectId, folderId)
    const [action, setAction] = React.useState<FileAction>()
    const [search, setSearch] = React.useState("")
    const [sort, setSort] = React.useState<Sort>("Name")
    const [descending, setDescending] = React.useState(false)
    const [dragging, setDragging] = React.useState(false)
    const opened = React.useRef(fileId)
    const view = useStorageSettled(React.useMemo(() => ({folderId, search}), [folderId, search]), ready)
    const current = folderId && data?.tree.get(folderId)
    const file = fileId && data?.files.get(folderId)?.find(item => item.id === fileId)
    const missing = data && (invalid || (folderId && !current))
    const missingFile = data && ready && fileId && !file
    const canCreate = !!data?.canCreate && !missing

    const order = React.useCallback((next: Sort) => {
        setDescending(next === sort ? !descending : next !== "Name")
        setSort(next)
    }, [descending, sort])
    const close = React.useCallback(() => setAction(undefined), [])
    const closePreview = React.useCallback(() => navigate(folderId, undefined, true), [folderId, navigate])
    const openFolder = React.useCallback((id?: StorageFolderId) => {
        React.startTransition(() => {
            setSearch("")
            navigate(id)
        })
    }, [navigate])
    const open = React.useCallback((entry: Entry) => {
        if ("name" in entry) return openFolder(entry.id)
        navigate(folderId, entry.id)
    }, [folderId, navigate, openFolder])
    const changed = React.useCallback(() => {
        close()
        setSearch("")
        refresh()
    }, [close, refresh])
    const drop = React.useCallback((event: React.DragEvent) => {
        event.preventDefault()
        setDragging(false)
        if (!canCreate || action || fileId) return
        if (Array.from(event.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
            toast({title: "Use Choose folder to keep subfolders together.", color: "info"})
            return setAction({kind: "upload", files: []})
        }
        const files = Array.from(event.dataTransfer.files)
        if (files.length) setAction({kind: "upload", files})
    }, [action, canCreate, fileId])

    React.useEffect(() => {
        const restore = () => {
            setAction(undefined)
            setSearch("")
        }
        window.addEventListener("popstate", restore)
        return () => window.removeEventListener("popstate", restore)
    }, [])

    // Closing a preview puts the keyboard back on the file it was opened from.
    React.useEffect(() => {
        if (!fileId && opened.current) document.querySelector<HTMLElement>(`[data-entry="${opened.current}"]`)?.focus()
        opened.current = fileId
    }, [fileId])

    if (fileId && !missing && !missingFile && !error) return <Card h="100%" w="100%" paddingSize="sm" color="secondary" className={styles.viewer}
        onDragOver={event => event.preventDefault()} onDrop={event => event.preventDefault()}>
        {file ? <StorageObjectPreviewView key={file.id} file={file} service={service} onClose={closePreview}/>
            : <Flex h="100%" className={styles.empty}><Text role="status">Opening file…</Text></Flex>}
    </Card>

    return <div className={styles.browser} role="region" aria-label="Project files" aria-busy={loading}
        onDragOver={event => {
            event.preventDefault()
            if (canCreate && !action && event.dataTransfer.types.includes("Files")) setDragging(true)
        }}
        onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
        }} onDrop={drop}>
        <ScrollArea h="100%" type="scroll">
            <ScrollAreaViewport>
                <div className={styles.page}>
                    <StorageExplorerToolbarComponent folder={current?.name} canCreate={canCreate} loading={loading}
                        search={search} sort={sort} descending={descending} onSearch={setSearch} onSort={order}
                        onRefresh={refresh} onAction={setAction}/>
                    {missing || missingFile || error ? <Flex className={styles.empty} role="alert">
                        <Text>{error ?? (missing ? "This folder is unavailable." : "This file is unavailable.")}</Text>
                        <Button onClick={error ? refresh : () => navigate(undefined, undefined, true)}>
                            {error ? "Retry" : "Go to all files"}
                        </Button>
                    </Flex> : data ? <StorageObjectGridView tree={data.tree} files={data.files} errors={data.errors}
                        folderId={view.folderId} service={service} canCreate={canCreate} search={view.search} sort={sort}
                        descending={descending} leaving={view.folderId !== folderId} onFolder={openFolder} onOpen={open} onAction={setAction}
                        empty={<Flex className={styles.empty}>
                            <Icon icon="folder-open" size={36} stroke={1.4}/>
                            <Text size="lg" hierarchy="secondary" role="status">This folder is empty</Text>
                            {canCreate && <Button onClick={() => setAction({kind: "upload", files: []})}>
                                <Icon icon="upload" size={16}/> Upload files
                            </Button>}
                        </Flex>}/> : <Flex className={styles.empty}><Text role="status">Loading files…</Text></Flex>}
                </div>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar orientation="vertical"><ScrollAreaThumb/></ScrollAreaScrollbar>
        </ScrollArea>
        {dragging && <Card className={styles.drop} dashed role="status">
            <Icon icon="upload" size={24}/><Text>Drop files into {current?.name ?? "All files"}</Text>
        </Card>}
        {action?.kind === "upload" && <StorageObjectUploadView initialFiles={action.files} projectId={projectId}
            folderId={folderId} folderName={current?.name} onClose={close} onChanged={changed}/>}
        {action && action.kind !== "upload" && data && <StorageObjectDialogView action={action} projectId={projectId}
            tree={data.tree} folderId={folderId} service={service} onClose={close} onChanged={changed}/>}
    </div>
}
