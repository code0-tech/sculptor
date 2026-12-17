import React from "react"
import {Button, Icon, Menu, MenuContent, MenuItem, MenuPortal, MenuTrigger} from "@code0-tech/pictor"
import type {Entry, FileAction} from "../services/StorageObject.types"
import type {StorageObjectService} from "../services/StorageObject.service"
import {downloadFile} from "../utils/StorageObject.download.util"
import styles from "../pages/Files.module.scss"

interface Props {
    entry: Entry
    service: StorageObjectService
    canCreate: boolean
    available: boolean
    expanded: boolean
    onAction: (action: FileAction) => void
    onOpen: () => void
}

export const StorageEntryMenuComponent: React.FC<Props> = props => {
    const {entry, service, canCreate, available, onAction, onOpen} = props
    const [open, setOpen] = React.useState(false)
    const name = "name" in entry ? entry.name : entry.fileName
    const file = "fileName" in entry ? entry : undefined
    const writable = entry.userAbilities.updateStorageObject

    // A closing portal can intercept the next click on the same row during its exit animation.
    return <Menu modal={false} open={open} onOpenChange={setOpen}>
        <MenuTrigger asChild>
            <Button paddingSize="xxs" variant="none" className={styles.actions} aria-label={`Actions for ${name}`}><Icon icon="dots" size={16}/></Button>
        </MenuTrigger>
        {open && <MenuPortal>
            <MenuContent align="end" onCloseAutoFocus={event => event.preventDefault()}>
                <MenuItem onSelect={onOpen}><Icon icon={props.expanded ? "chevron-up" : "eye"} size={16}/> {props.expanded ? "Collapse" : "Open"}</MenuItem>
                {file && available && <MenuItem onSelect={() => downloadFile(service, file)}>
                    <Icon icon="download" size={16}/> Download
                </MenuItem>}
                {writable && <MenuItem onSelect={() => onAction({kind: "rename", entry})}>
                    <Icon icon="pencil" size={16}/> Rename
                </MenuItem>}
                {writable && <MenuItem onSelect={() => onAction({kind: "move", entry})}>
                    <Icon icon="folder-share" size={16}/> Move
                </MenuItem>}
                {file && available && canCreate && <MenuItem onSelect={() => onAction({kind: "copy", entry: file})}>
                    <Icon icon="copy" size={16}/> Copy to…
                </MenuItem>}
                {file && writable && <MenuItem onSelect={() => onAction({kind: "expiry", entry: file})}>
                    <Icon icon="clock" size={16}/> Set expiry
                </MenuItem>}
                {entry.userAbilities.deleteStorageObject && <MenuItem onSelect={() => onAction({kind: "delete", entry})}>
                    <Icon icon="trash" size={16}/> Delete
                </MenuItem>}
            </MenuContent>
        </MenuPortal>}
    </Menu>
}
