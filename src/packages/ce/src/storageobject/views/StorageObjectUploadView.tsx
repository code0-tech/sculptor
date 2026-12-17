import React from "react"
import {Button, Card, DialogFooter, Flex, Icon, Input, ProgressLinear, Text} from "@code0-tech/pictor"
import {toast} from "@code0-tech/pictor/dist/components/toast/Toast"
import {useUserSession} from "@edition/user/hooks/User.session.hook"
import {StorageDialogComponent} from "../components/StorageDialogComponent"
import {uploadStorageObject} from "../utils/StorageObject.upload.util"
import {formatBytes} from "../utils/StorageObject.formatBytes.util"
import styles from "../pages/Files.module.scss"

interface Props {
    projectId: string
    folderId?: string
    folderName?: string
    initialFiles: File[]
    onChanged: () => void
    onClose: () => void
}

export const StorageObjectUploadView: React.FC<Props> = ({projectId, folderId, folderName, initialFiles, onChanged, onClose}) => {
    const session = useUserSession()
    const [files, setFiles] = React.useState(initialFiles)
    const [expiry, setExpiry] = React.useState("")
    const [progress, setProgress] = React.useState<number>()
    const [errors, setErrors] = React.useState<string[]>([])
    const [changed, setChanged] = React.useState(false)
    const input = React.useRef<HTMLInputElement>(null)
    const directory = React.useRef<HTMLInputElement>(null)
    const controller = React.useRef<AbortController | null>(null)
    const busy = progress !== undefined

    const choose = React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        setFiles(Array.from(event.target.files ?? []))
        event.target.value = ""
        setErrors([])
    }, [])
    const upload = React.useCallback(async () => {
        if (busy || !files.length) return
        if (expiry && Date.parse(expiry) <= Date.now()) return setErrors(["Choose a future time."])
        setErrors([])
        setProgress(0)
        const request = new AbortController()
        controller.current = request
        const failed: File[] = []
        const messages: string[] = []
        for (const [index, file] of files.entries()) {
            if (request.signal.aborted) break
            try {
                await uploadStorageObject({file, projectId, folderId, session: session?.token, signal: request.signal,
                    expiresAt: expiry, onProgress: value => setProgress(Math.round((index * 100 + value) / files.length))})
            } catch (reason) {
                failed.push(file)
                messages.push(`${file.webkitRelativePath || file.name} · ${reason instanceof Error ? reason.message : "Upload failed"}`)
            }
        }
        if (request.signal.aborted) return onChanged()
        setProgress(undefined)
        setChanged(changed || files.length > failed.length)
        setFiles(failed)
        setErrors(messages)
        if (failed.length) return
        toast({title: `Uploaded ${files.length} ${files.length === 1 ? "file" : "files"}`, color: "success"})
        onChanged()
    }, [busy, changed, expiry, files, folderId, onChanged, projectId, session])

    React.useEffect(() => () => controller.current?.abort(), [])

    return <StorageDialogComponent title="Upload files" busy={busy} onClose={changed ? onChanged : onClose}>
        <Text size="md" hierarchy="secondary" style={{overflowWrap: "anywhere"}}>Upload to {folderName ?? "All files"}</Text>
        <Input ref={input} wrapperComponent={{display: "none"}} type="file" multiple onChange={choose}/>
        <Input ref={directory} wrapperComponent={{display: "none"}} type="file" multiple {...{webkitdirectory: ""}} onChange={choose}/>
        <Flex className={styles.wrap}>
            <Button disabled={busy} onClick={() => input.current?.click()}><Icon icon="upload" size={16}/> Choose files</Button>
            <Button disabled={busy} onClick={() => directory.current?.click()}><Icon icon="folder" size={16}/> Choose folder</Button>
        </Flex>
        {!!files.length && <Card mah="25dvh" style={{overflow: "auto"}}>
            {files.map((file, i) => <Flex key={i} justify="space-between" align="center" py={.25} style={{gap: ".5rem"}}>
                <Text size="md" style={{overflowWrap: "anywhere"}}>{file.webkitRelativePath || file.name}</Text>
                <Text size="md" hierarchy="secondary" flex="none">{formatBytes(file.size)}</Text>
            </Flex>)}
        </Card>}
        <Input type="datetime-local" title="Expires at (optional, local time)" disabled={busy} value={expiry}
            onChange={event => setExpiry(event.currentTarget.value)}/>
        <Text size="md" hierarchy="secondary">Existing files are kept. Duplicate names get a number.</Text>
        {busy && <ProgressLinear w="100%" h="7px" aria-label="Upload progress" value={progress} max={100}/>}
        {errors.length > 0 && <Card color="error" role="alert" mah="20dvh" style={{overflow: "auto"}}>
            {errors.map((message, index) => <Text display="block" size="md" key={index}>{message}</Text>)}
        </Card>}
        <DialogFooter>
            <Button onClick={busy ? () => controller.current?.abort() : changed ? onChanged : onClose}>
                {busy ? "Stop upload" : "Cancel"}
            </Button>
            <Button color="info" disabled={busy || !files.length || !session} onClick={upload}>
                {busy ? `Uploading ${progress}%` : `Upload ${files.length || ""} ${files.length === 1 ? "file" : "files"}`}
            </Button>
        </DialogFooter>
    </StorageDialogComponent>
}
