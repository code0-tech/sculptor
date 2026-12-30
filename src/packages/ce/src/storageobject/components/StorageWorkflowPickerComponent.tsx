import React from "react"
import {useParams} from "next/navigation"
import {Button, DialogFooter, Flex, Icon, Input, Text} from "@code0-tech/pictor"
import {useUserSession} from "@edition/user/hooks/User.session.hook"
import {StorageDialogComponent} from "./StorageDialogComponent"
import {StorageObjectListView} from "../views/StorageObjectListView"
import {useStorageSettled} from "../hooks/StorageObject.settled.hook"
import {useStorageObjects} from "../hooks/StorageObject.hook"
import {workflowFile} from "../utils/StorageObject.workflowFile.util"
import {uploadStorageObject} from "../utils/StorageObject.upload.util"
import type {Entry, StorageFolderId, WorkflowFile} from "../services/StorageObject.types"
import styles from "../pages/Files.module.scss"

interface Props {
    selected: WorkflowFile[]
    multiple: boolean
    mime?: string
    onSelect: (files: WorkflowFile[]) => void
    onClose: () => void
}

export const StorageWorkflowPickerComponent: React.FC<Props> = ({selected, multiple, mime, onSelect, onClose}) => {
    const params = useParams<{namespaceId: string, projectId: string}>()
    const session = useUserSession()
    const [folder, setFolder] = React.useState<StorageFolderId>()
    const [search, setSearch] = React.useState("")
    const [files, setFiles] = React.useState(selected)
    const [busy, setBusy] = React.useState(false)
    const [failure, setFailure] = React.useState<string>()
    const input = React.useRef<HTMLInputElement>(null)
    const uploadController = React.useRef<AbortController | null>(null)
    const projectId = `gid://sagittarius/NamespaceProject/${Number(params.projectId)}` as const
    const {data, expanded, toggle, ready, error, refresh} = useStorageObjects(
        `gid://sagittarius/Namespace/${Number(params.namespaceId)}`, projectId, folder)
    const view = useStorageSettled(React.useMemo(() => ({folder, expanded, search}), [folder, expanded, search]), ready)
    const selection = React.useMemo(() => new Set(files.map(item => item.id)), [files])
    const accepts = React.useCallback((contentType: string) => {
        const type = contentType.split(";")[0].trim().toLowerCase()
        const filter = mime?.toLowerCase()
        return !filter || filter === "*/*" || type === filter ||
            (filter.endsWith("/*") && type.startsWith(filter.slice(0, -1)))
    }, [mime])
    const choose = React.useCallback((entry: Entry, parent?: StorageFolderId) => {
        if (busy) return
        setFailure(undefined)
        if ("name" in entry) {
            const opening = !expanded.has(entry.id) || !!search.trim()
            toggle(entry.id, opening)
            setFolder(opening ? entry.id : parent)
            setSearch("")
            return
        }
        const file = workflowFile(entry)
        if (!multiple) return setFiles([file])
        setFiles(current => selection.has(file.id) ? current.filter(item => item.id !== file.id) : [...current, file])
    }, [busy, expanded, multiple, search, selection, toggle])
    const upload = React.useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
        const batch = Array.from(event.target.files ?? [])
        event.target.value = ""
        if (!batch.length || busy) return
        if (batch.some(item => !accepts(item.type))) return setFailure(`Choose a file of type ${mime}.`)
        setBusy(true)
        setFailure(undefined)
        const controller = new AbortController()
        uploadController.current = controller
        try {
            for (const file of batch) {
                const result = await uploadStorageObject({file, projectId, folderId: folder,
                    session: session?.token, signal: controller.signal})
                const stored = workflowFile(result)
                setFiles(current => multiple ? [...current, stored] : [stored])
            }
            setSearch("")
        } catch (reason) {
            setFailure(reason instanceof Error ? reason.message : "Couldn’t upload this file.")
        } finally {
            setBusy(false)
            refresh()
        }
    }, [accepts, busy, folder, mime, multiple, projectId, refresh, session])
    React.useEffect(() => () => uploadController.current?.abort(), [])

    return <StorageDialogComponent title={multiple ? "Choose project files" : "Choose a project file"} busy={busy} onClose={onClose}>
        <Flex align="center" justify="space-between">
            <Button disabled={busy} variant="none" onClick={() => {setFolder(undefined); setSearch("")}}>All files</Button>
            {folder && <Text className={styles.truncate}>{data?.tree.get(folder)?.name}</Text>}
            {data?.canCreate && <Button disabled={busy || !session} onClick={() => input.current?.click()} flex="none">
                <Icon icon="upload" size={15}/>{busy ? "Uploading…" : "Upload"}
            </Button>}
            <Input type="file" ref={input} wrapperComponent={{display: "none"}} multiple={multiple} accept={mime} onChange={upload}/>
        </Flex>
        <Input type="search" aria-label="Search this folder" placeholder="Search this folder"
            value={search} onChange={event => setSearch(event.currentTarget.value)}/>
        <Flex h="min(36dvh, 22rem)" mih="7rem" style={{flexDirection: "column"}}>
            {data && <StorageObjectListView tree={data.tree} files={data.files} errors={data.errors}
                expanded={view.expanded} folderId={view.folder} search={view.search} sort="Name"
                descending={false} onOpen={choose} selection={selection} accepts={accepts}/>}
            {!data && <Text role="status">{error ?? "Loading files…"}</Text>}
            {error && <Button onClick={refresh}>Retry</Button>}
        </Flex>
        {multiple && !!files.length && <Flex className={styles.wrap} mah="6rem" style={{overflow: "auto"}}>
            {files.map(item => <Button key={item.id} aria-label={`Remove ${item.fileName}`} disabled={busy}
                onClick={() => setFiles(current => current.filter(file => file.id !== item.id))}>
                <Text className={styles.truncate}>{item.fileName}</Text><Icon icon="x" size={14}/>
            </Button>)}
        </Flex>}
        {failure && <Text role="alert">{failure}</Text>}
        <DialogFooter>
            <Button onClick={busy ? () => uploadController.current?.abort() : onClose}>{busy ? "Stop upload" : "Cancel"}</Button>
            <Button color="info" disabled={busy || !files.length} onClick={() => onSelect(files)}>
                {multiple ? `Use files (${files.length})` : "Use file"}
            </Button>
        </DialogFooter>
    </StorageDialogComponent>
}
