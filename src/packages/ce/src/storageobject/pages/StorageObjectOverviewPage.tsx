"use client"

import React from "react"
import {useParams} from "next/navigation"
import {Button, Card, Flex, Icon, Text} from "@code0-tech/pictor"
import {toast} from "@code0-tech/pictor/dist/components/toast/Toast"
import {ProjectMenuView} from "@edition/project/views/ProjectMenuView"
import type {Entry, FileAction, StorageFolderId} from "../services/StorageObject.types"
import {useStorageObjects} from "../hooks/StorageObject.hook"
import {useStorageNavigation} from "../hooks/StorageObject.navigation.hook"
import {StorageObjectListView} from "../views/StorageObjectListView"
import {StorageExplorerToolbarComponent} from "../components/StorageExplorerToolbarComponent"
import {StorageObjectDialogView} from "../views/StorageObjectDialogView"
import {StorageObjectPreviewView} from "../views/StorageObjectPreviewView"
import {StorageObjectUploadView} from "../views/StorageObjectUploadView"
import {folderPath} from "../utils/StorageObject.folderPath.util"
import type {Sort} from "../utils/StorageObject.explorerRows.util"
import styles from "./Files.module.scss"

interface Dialog {
    action: FileAction
    parent?: StorageFolderId
}

export const StorageObjectOverviewPage: React.FC = () => {
    const params = useParams<{namespaceId: string, projectId: string}>()
    return <Browser key={`${params.namespaceId}/${params.projectId}`}/>
}

const Browser: React.FC = () => {
    const params = useParams<{namespaceId: string, projectId: string}>()
    const {folderId, fileId, previewParent, invalid, navigate} = useStorageNavigation()
    const projectId = `gid://sagittarius/NamespaceProject/${Number(params.projectId)}` as const
    const {service, data, error, loading, refresh, expanded, toggle, reveal} = useStorageObjects(
        `gid://sagittarius/Namespace/${Number(params.namespaceId)}`, projectId, folderId, fileId ? previewParent : undefined)
    const [dialog, setDialog] = React.useState<Dialog>()
    const [search, setSearch] = React.useState("")
    const [sort, setSort] = React.useState<Sort>("Name")
    const [descending, setDescending] = React.useState(false)
    const [dragging, setDragging] = React.useState(false)
    const current = folderId && data?.tree.get(folderId)
    const file = fileId && data?.files.get(previewParent)?.find(item => item.id === fileId)
    const missing = data && (invalid || (folderId && !current))
    const missingFile = data && fileId && !file && (data.files.has(previewParent) ||
        (previewParent && (!data.tree.has(previewParent) || data.errors.has(previewParent))))
    const canCreate = !!data?.canCreate && !missing && !loading
    const action = dialog?.action

    const order = React.useCallback((next: Sort) => {
        setDescending(next === sort ? !descending : next !== "Name")
        setSort(next)
    }, [descending, sort])
    const showDialog = React.useCallback((action: FileAction, parent?: StorageFolderId) => setDialog({action, parent}), [])
    const close = React.useCallback(() => setDialog(undefined), [])
    const closePreview = React.useCallback(() => navigate(folderId, undefined, undefined, true), [folderId, navigate])
    const root = React.useCallback(() => {
        setSearch("")
        navigate(undefined, fileId, previewParent)
    }, [fileId, navigate, previewParent])
    const open = React.useCallback((entry: Entry, parent?: StorageFolderId) => {
        if ("fileName" in entry) return navigate(parent, entry.id, parent)
        const opening = !expanded.has(entry.id) || !!search.trim()
        toggle(entry.id, opening)
        setSearch("")
        navigate(opening ? entry.id : parent, fileId, previewParent)
    }, [expanded, fileId, navigate, previewParent, search, toggle])
    const changed = React.useCallback(() => {
        close()
        setSearch("")
        if (action?.kind === "delete" && "name" in action.entry && data) {
            const inside = (id?: StorageFolderId) => folderPath(data.tree, id).some(folder => folder.id === action.entry.id)
            const target = inside(folderId) ? dialog?.parent : folderId
            navigate(target, inside(previewParent) ? undefined : fileId, previewParent, true)
        } else if ((action?.kind === "delete" || action?.kind === "move") && action.entry.id === fileId) {
            closePreview()
        }
        refresh()
    }, [action, close, closePreview, data, dialog, fileId, folderId, navigate, previewParent, refresh])
    const drop = React.useCallback((event: React.DragEvent) => {
        event.preventDefault()
        setDragging(false)
        if (!canCreate || action) return
        if (Array.from(event.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
            toast({title: "Use Choose folder to keep subfolders together.", color: "info"})
            return showDialog({kind: "upload", files: []}, folderId)
        }
        const files = Array.from(event.dataTransfer.files)
        if (files.length) showDialog({kind: "upload", files}, folderId)
    }, [action, canCreate, folderId, showDialog])

    React.useEffect(() => {
        const restore = () => {
            reveal()
            setDialog(undefined)
            setSearch("")
        }
        window.addEventListener("popstate", restore)
        return () => window.removeEventListener("popstate", restore)
    }, [reveal])

    return <Flex className={styles.browser} role="region" aria-label="Project files" aria-busy={loading}
        data-viewing={!!fileId} onDragOver={event => {
            event.preventDefault()
            if (canCreate && !action && event.dataTransfer.types.includes("Files")) setDragging(true)
        }}
        onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
        }} onDrop={drop}>
        <Flex className={styles.explorer}>
            <StorageExplorerToolbarComponent folder={current?.name} canCreate={canCreate} loading={loading}
                search={search} sort={sort} descending={descending} onSearch={setSearch} onSort={order}
                onRoot={root} onRefresh={refresh} onAction={action => showDialog(action, folderId)}/>
            {data && <StorageObjectListView tree={data.tree} files={data.files} errors={data.errors}
                expanded={expanded} folderId={folderId} fileId={fileId} service={service} canCreate={canCreate}
                search={search} sort={sort} descending={descending} onOpen={open} onAction={showDialog}/>}
            {!data && <Flex className={styles.empty}>
                <Text role={error ? "alert" : "status"}>{error ?? "Loading files…"}</Text>
                {error && <Button onClick={refresh}>Retry</Button>}
            </Flex>}
            <Flex className={styles.project} data-qa-selector="dashboard-project-menu">
                <ProjectMenuView backToProject/>
            </Flex>
        </Flex>
        <Card className={styles.viewer} flex={1} miw="0" mih="0" paddingSize="sm" color="secondary">
            {missing || missingFile || error ? <Flex className={styles.empty} role="alert">
                <Text>{error ?? (missing ? "This folder is unavailable." : "This file is unavailable.")}</Text>
                <Button onClick={error ? refresh : () => navigate(undefined, undefined, undefined, true)}>
                    {error ? "Retry" : "Go to all files"}
                </Button>
            </Flex> : file ? <StorageObjectPreviewView key={file.id} file={file} service={service} onClose={closePreview}/> :
                <Flex className={styles.empty}>
                    <Icon icon="file-search" size={36} stroke={1.4}/>
                    <Text size="lg" hierarchy="secondary" role="status">{fileId ? "Opening file…" : "Select a file to preview"}</Text>
                    {canCreate && !fileId && <Button onClick={() => showDialog({kind: "upload", files: []}, folderId)}>
                        <Icon icon="upload" size={16}/> Upload files
                    </Button>}
                </Flex>}
        </Card>
        {dragging && <Card className={styles.drop} dashed role="status">
            <Icon icon="upload" size={24}/><Text>Drop files into {current?.name ?? "All files"}</Text>
        </Card>}
        {action?.kind === "upload" && <StorageObjectUploadView initialFiles={action.files} projectId={projectId}
            folderId={dialog?.parent} folderName={current?.name} onClose={close} onChanged={changed}/>}
        {action && action.kind !== "upload" && data && <StorageObjectDialogView action={action} projectId={projectId}
            tree={data.tree} folderId={dialog?.parent} service={service} onClose={close} onChanged={changed}/>}
    </Flex>
}
