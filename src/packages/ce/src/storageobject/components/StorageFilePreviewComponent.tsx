import React from "react"
import {Button, Dialog, DialogContent, DialogOverlay, DialogPortal, DialogTitle, Flex, Text} from "@code0-tech/pictor"
import type {StorageObject, WorkflowFile} from "../services/StorageObject.types"
import {useProjectStorage} from "../hooks/StorageObject.service.hook"
import {StorageObjectPreviewView} from "../views/StorageObjectPreviewView"

interface Props {
    file: WorkflowFile
    onClose: () => void
}

export const StorageFilePreviewComponent: React.FC<Props> = ({file, onClose}) => {
    const service = useProjectStorage()
    const [current, setCurrent] = React.useState<StorageObject | null>()
    const [error, setError] = React.useState<string>()
    React.useEffect(() => {
        const controller = new AbortController()
        // The execution contains a snapshot. Check access and expiry in the current project on every open.
        service.file(`gid://sagittarius/StorageObject/${file.id}`).then(result => {
            if (!controller.signal.aborted) setCurrent(result ?? null)
        }).catch(() => {
            if (!controller.signal.aborted) setError("Couldn’t load the file. Close the preview and try again.")
        })
        return () => controller.abort()
    }, [file.id, service])

    return <Dialog open onOpenChange={open => { if (!open) onClose() }}>
        <DialogPortal>
            <DialogOverlay/>
            <DialogContent w="94vw" maw="94vw" h="92dvh" mah="92dvh" p={1} aria-describedby={undefined}
                onEscapeKeyDown={event => {
                    if (document.fullscreenElement || document.querySelector('[data-expanded="true"][aria-label="File preview"]')) {
                        event.preventDefault()
                    }
                }}>
                <DialogTitle style={{position: "absolute", clipPath: "inset(50%)"}}>{file.fileName}</DialogTitle>
                {current ? <StorageObjectPreviewView file={current} service={service} onClose={onClose}/> :
                    <Flex h="100%" align="center" justify="center" style={{flexDirection: "column", gap: "1rem"}}>
                        <Text role={error || current === null ? "alert" : "status"} size="md">
                            {error ?? (current === null ? "This file is no longer available in this project." : "Opening file…")}
                        </Text>
                        <Button onClick={onClose}>Close</Button>
                    </Flex>}
            </DialogContent>
        </DialogPortal>
    </Dialog>
}
