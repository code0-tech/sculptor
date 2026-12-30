import React from "react"
import {Button, Flex, Icon, Text} from "@code0-tech/pictor"
import {useStorageExpiry} from "../hooks/StorageObject.expiry.hook"
import {useStorageFullscreen} from "../hooks/StorageObject.fullscreen.hook"
import {StorageEntryIconComponent} from "../components/StorageEntryIconComponent"
import {StorageMediaComponent} from "../components/StorageMediaComponent"
import {StoragePdfComponent} from "../components/StoragePdfComponent"
import type {StorageObjectService} from "../services/StorageObject.service"
import type {StorageObject} from "../services/StorageObject.types"
import {formatBytes} from "../utils/StorageObject.formatBytes.util"
import {downloadFile} from "../utils/StorageObject.download.util"
import {previewType} from "../utils/StorageObject.previewType.util"
import styles from "../pages/Files.module.scss"
import preview from "./StorageObjectPreview.module.scss"

interface Props {
    service: StorageObjectService
    file: StorageObject
    onClose: () => void
}

export const StorageObjectPreviewView: React.FC<Props> = ({service, file, onClose}) => {
    const {viewer, expanded, toggle} = useStorageFullscreen(onClose)
    const [blob, setBlob] = React.useState<Blob>()
    const [url, setUrl] = React.useState<string>()
    const [text, setText] = React.useState<string>()
    const [error, setError] = React.useState<string>()
    const now = useStorageExpiry([file])
    const {id, contentType, expiresAt} = file
    const kind = previewType(contentType)
    const unavailable = file.status === "PENDING" || !!expiresAt && Date.parse(expiresAt) <= now
    const tooLarge = Number(file.byteSize) > (kind === "text" ? 2 : 50) * 1024 * 1024
    const fullscreenLabel = expanded ? "Exit full screen" : "Full screen"
    const origin = file.origin === "USER_UPLOAD" ? "Uploaded" : "Workflow output"
    const details = `${formatBytes(file.byteSize)} · ${contentType} · ${origin} · ${new Date(file.createdAt).toLocaleString()}`
    const message = React.useMemo(() => {
        if (unavailable) return file.status === "PENDING" ? "This upload hasn’t finished yet." : "This file has expired."
        if (!kind) return "Download this file to open it in a compatible app."
        if (tooLarge) return "This file is too large to preview. Download it to view the full file."
        return error
    }, [unavailable, file.status, kind, tooLarge, error])
    const unsupported = React.useCallback(() => setError("This file can’t be displayed in the browser."), [])

    React.useEffect(() => {
        if (unavailable || tooLarge || !kind) return
        const controller = new AbortController()
        const {signal} = controller
        service.downloadUrl(id).then(async link => {
            if (signal.aborted) return
            const response = await fetch(link, {signal, cache: "no-store"})
            if (!response.ok) throw new Error("Couldn’t load the preview. Refresh and try again.")
            if (kind === "text") {
                const value = await response.text()
                if (!signal.aborted) setText(value)
                return
            }
            const content = await response.blob()
            if (!signal.aborted) setBlob(content.slice(0, content.size, contentType))
        }).catch(reason => {
            if (!signal.aborted) setError(reason instanceof Error ? reason.message : "Couldn’t open this file.")
        })
        return () => controller.abort()
    }, [id, contentType, kind, unavailable, tooLarge, service])

    React.useEffect(() => {
        if (unavailable || !blob || kind === "pdf") return
        const source = URL.createObjectURL(blob)
        if (kind !== "image") {
            setUrl(source)
            return () => URL.revokeObjectURL(source)
        }
        const image = new Image()
        image.onload = () => setUrl(source)
        image.onerror = unsupported
        image.src = source
        return () => {
            image.onload = image.onerror = null
            URL.revokeObjectURL(source)
        }
    }, [blob, kind, unavailable, unsupported])

    return <Flex ref={viewer} role="region" aria-label="File preview" className={preview.viewer}
        data-expanded={expanded} w="100%" h="100%" flex={1}>
        <Flex className={preview.header}>
            <StorageEntryIconComponent entry={file}/>
            <Flex flex={1} miw="0" className={preview.title}>
                <Text role="heading" aria-level={2} className={styles.truncate} title={file.fileName} size="md">{file.fileName}</Text>
                <Text size="sm" hierarchy="tertiary" className={styles.truncate} title={details}>
                    {expiresAt && `Expires ${new Date(expiresAt).toLocaleString()} · `}
                    {formatBytes(file.byteSize)}
                    <Text className={preview.details} size="sm" hierarchy="tertiary"> · {contentType} · {origin} {new Date(file.createdAt).toLocaleDateString()}</Text>
                </Text>
            </Flex>
            {!unavailable && <Button onClick={() => downloadFile(service, file)} aria-label="Download" title="Download">
                <Icon icon="download" size={16}/><Text className={preview.downloadLabel}>Download</Text>
            </Button>}
            <Button variant="none" aria-label={fullscreenLabel} title={fullscreenLabel} onClick={toggle}>
                <Icon icon={expanded ? "arrows-minimize" : "arrows-maximize"} size={17}/>
            </Button>
            <Button autoFocus variant="none" aria-label="Close" title="Close preview" onClick={onClose}><Icon icon="x" size={17}/></Button>
        </Flex>
        <Flex flex={1} mih="0" miw="0" align="center" justify="center">
            {message ? <Flex className={styles.empty} role="status">
                <Icon icon="file-unknown" size={32}/><Text>{message}</Text>
            </Flex> : <>
                {text === undefined && (kind === "pdf" ? !blob : !url) && <Text role="status">Opening file…</Text>}
                {kind === "pdf" && blob && <StoragePdfComponent file={blob} onError={unsupported}/>}
                {kind === "image" && url && <Flex role="img" aria-label={file.fileName} w="100%" h="100%"
                    style={{background: `center / contain no-repeat url("${url}")`}}>{null}</Flex>}
                {(kind === "audio" || kind === "video") && url && <StorageMediaComponent
                    kind={kind} src={url} onError={unsupported}/>}
                {kind === "text" && text !== undefined && <Text size="md" ff="monospace" h="100%" w="100%"
                    className={preview.text} tabIndex={0}>{text || "Empty file"}</Text>}
            </>}
        </Flex>
    </Flex>
}
