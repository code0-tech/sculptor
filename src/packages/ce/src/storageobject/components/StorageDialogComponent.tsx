import React from "react"
import {Button, Dialog, DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogTitle, Flex, Icon} from "@code0-tech/pictor"
import styles from "../pages/Files.module.scss"

interface Props extends React.PropsWithChildren {
    title: string
    onClose: () => void
    busy?: boolean
}

export const StorageDialogComponent: React.FC<Props> = ({title, children, busy, onClose}) => {
    return <Dialog open onOpenChange={open => {
        if (!open && !busy) onClose()
    }}>
        <DialogPortal>
            <DialogOverlay/>
            <DialogContent aria-describedby={undefined} mah="92dvh" className={styles.column}
                onOpenAutoFocus={event => {
                    const input = (event.target as HTMLElement).querySelector<HTMLInputElement>("input[type=text]")
                    if (!input) return
                    event.preventDefault()
                    input.focus()
                    input.select()
                }}>
                <Flex align="center" style={{gap: ".5rem"}}>
                    <DialogTitle flex={1} className={styles.truncate} title={title}>{title}</DialogTitle>
                    <DialogClose asChild>
                        <Button variant="none" disabled={busy} aria-label="Close"><Icon icon="x" size={16}/></Button>
                    </DialogClose>
                </Flex>
                {children}
            </DialogContent>
        </DialogPortal>
    </Dialog>
}
