import React from "react"
import {toast} from "@code0-tech/pictor/dist/components/toast/Toast"
import {useUserSession} from "@edition/user/hooks/User.session.hook"
import {FileAction, StorageFolder, StorageFolderId} from "../services/StorageObject.types"
import {StorageObjectService} from "../services/StorageObject.service"
import {StorageDialogComponent} from "../components/StorageDialogComponent"
import {StorageFolderTreeComponent} from "../components/StorageFolderTreeComponent"
import {folderPath} from "../utils/StorageObject.folderPath.util"
import {uploadStorageObject} from "../utils/StorageObject.upload.util"
import {Button, Card, DialogFooter, Input, Text} from "@code0-tech/pictor"

interface Props {
    service: StorageObjectService
    action: Exclude<FileAction, {kind: "upload"}>
    tree: Map<StorageFolderId, StorageFolder>
    folderId?: StorageFolderId
    projectId: string
    onChanged: () => void
    onClose: () => void
}

export const StorageObjectDialogView: React.FC<Props> = props => {
    const {action, service, tree, projectId, folderId, onChanged, onClose} = props
    const session = useUserSession()
    const entry = "entry" in action ? action.entry : undefined
    const original = entry && ("name" in entry ? entry.name : entry.fileName)
    const initialExpiry = action.kind === "expiry" && action.entry.expiresAt ? new Date(action.entry.expiresAt) : null
    const [expiry, setExpiry] = React.useState(() => initialExpiry
        ? new Date(initialExpiry.getTime() - initialExpiry.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "")
    const [target, setTarget] = React.useState(folderId)
    const [name, setName] = React.useState(original ?? "")
    const [busy, setBusy] = React.useState(false)
    const [error, setError] = React.useState<string>()
    const destination = folderPath(tree, target).map(item => item.name).join(" / ")
    const choosing = action.kind === "move" || action.kind === "copy"
    const naming = action.kind === "rename" || action.kind === "create"
    const labels = {create: "New folder", rename: "Rename", delete: "Delete", move: "Move", copy: "Copy",
        expiry: "Set expiry"}
    const label = labels[action.kind]
    const submit = React.useCallback(async () => {
        if (busy) return
        setError(undefined)
        if (naming && (!name.trim() || [".", ".."].includes(name) || name.includes("/") || Array.from(name).length > 255)) {
            return setError("Enter a name of up to 255 characters without /, other than . or ..")
        }
        if (action.kind === "expiry" && expiry && Date.parse(expiry) <= Date.now()) return setError("Choose a future time.")
        setBusy(true)
        try {
            switch (action.kind) {
                case "create": await service.createFolder(name, folderId); break
                case "rename": await service.rename(action.entry, name); break
                case "delete": await service.delete(action.entry); break
                case "move": await service.move(action.entry, target ?? null); break
                case "expiry": await service.setExpiry(action.entry.id, expiry ? new Date(expiry).toISOString() : null); break
                case "copy": {
                    const response = await fetch(await service.downloadUrl(action.entry.id), {cache: "no-store"})
                    if (!response.ok) throw new Error("Couldn’t read this file. Refresh and try again.")
                    const file = new File([await response.blob()], action.entry.fileName, {type: action.entry.contentType})
                    const result = await uploadStorageObject({projectId, folderId: target, file, session: session?.token,
                        expiresAt: action.entry.expiresAt ?? undefined})
                    toast({title: `Copied to ${result.path}`, color: "success"})
                    break
                }
            }
            onChanged()
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Couldn’t save changes.")
        } finally {
            setBusy(false)
        }
    }, [action, busy, expiry, folderId, name, naming, onChanged, projectId, service, session, target])

    const disabled = busy || (naming && (!name.trim() || name === original)) || (action.kind === "move" && target === folderId)
    return <StorageDialogComponent title={original ? `${label} “${original}”` : label} busy={busy} onClose={onClose}>
        {action.kind === "create" && <Text size="md" hierarchy="secondary" style={{overflowWrap: "anywhere"}}>
            All files{destination && ` / ${destination}`}
        </Text>}
        {naming && <Input type="text" title="Name" value={name} onChange={event => setName(event.currentTarget.value)}
            required disabled={busy} onKeyDown={event => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing && !disabled) void submit()
            }}/>}
        {choosing && <>
            <Text size="md" hierarchy="secondary" style={{overflowWrap: "anywhere"}}>
                All files{destination && ` / ${destination}`}
            </Text>
            <Card mah="45dvh" style={{overflow: "auto"}}>
                <StorageFolderTreeComponent tree={tree} current={target} onSelect={setTarget} disabled={busy}
                    exclude={entry && "name" in entry ? entry.id : undefined}/>
            </Card>
        </>}
        {action.kind === "expiry" && <>
            <Input title="Expires at (local time)" type="datetime-local" value={expiry} disabled={busy}
                onChange={event => setExpiry(event.currentTarget.value)}/>
            {expiry ? <Button disabled={busy} onClick={() => setExpiry("")}>Remove expiry</Button>
                : <Text size="md">This file will be kept until you delete it.</Text>}
        </>}
        {action.kind === "delete" && <Text size="md">{"name" in action.entry
            ? "This will permanently delete the folder and every file and subfolder inside it."
            : "This will permanently delete the file. Workflows using it will lose access."} This can’t be undone.</Text>}
        {error && <Card color="error" role="alert"><Text size="md">{error}</Text></Card>}
        <DialogFooter>
            <Button disabled={busy} onClick={onClose}>Cancel</Button>
            <Button color={action.kind === "delete" ? "error" : "info"} disabled={disabled} onClick={submit}>
                {busy ? "Saving…" : ({move: "Move here", copy: "Copy here", create: "Create folder", expiry: "Save",
                    rename: "Rename", delete: "Delete"})[action.kind]}
            </Button>
        </DialogFooter>
    </StorageDialogComponent>
}
