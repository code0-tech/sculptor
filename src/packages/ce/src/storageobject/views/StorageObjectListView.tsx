import React from "react"
import {Badge, Button, Flex, Icon, Text} from "@code0-tech/pictor"
import type {Entry, FileAction, FolderFiles, StorageFolder, StorageFolderId, StorageObjectId} from "../services/StorageObject.types"
import type {StorageObjectService} from "../services/StorageObject.service"
import {StorageEntryIconComponent} from "../components/StorageEntryIconComponent"
import {StorageEntryMenuComponent} from "../components/StorageEntryMenuComponent"
import {useStorageExpiry} from "../hooks/StorageObject.expiry.hook"
import {explorerRows, type Sort} from "../utils/StorageObject.explorerRows.util"
import {formatBytes} from "../utils/StorageObject.formatBytes.util"
import styles from "../pages/Files.module.scss"

interface Props {
    tree: Map<StorageFolderId, StorageFolder>
    files: FolderFiles
    errors: Map<StorageFolderId, string>
    expanded: Set<StorageFolderId>
    folderId?: StorageFolderId
    fileId?: StorageObjectId
    service: StorageObjectService
    canCreate: boolean
    search: string
    sort: Sort
    descending: boolean
    onOpen: (entry: Entry, parent?: StorageFolderId) => void
    selection?: ReadonlySet<number>
    accepts?: (contentType: string) => boolean
    onAction?: (action: FileAction, parent?: StorageFolderId) => void
}

export const StorageObjectListView: React.FC<Props> = props => {
    const {tree, files, expanded, folderId, fileId, errors, service, canCreate, search, sort, descending, onOpen, onAction} = props
    const rows = React.useMemo(() => explorerRows({tree, files, expanded, folderId, errors, search, sort, descending}),
        [tree, files, expanded, folderId, errors, search, sort, descending])
    const visibleFiles = React.useMemo(() => rows.flatMap(row =>
        "entry" in row && "fileName" in row.entry ? [row.entry] : []), [rows])
    const now = useStorageExpiry(visibleFiles)

    return <Flex className={styles.entries} role="navigation" aria-label="File explorer">
        {rows.map(row => {
            const {level, parent} = row
            const indent = Math.min(level, 8) * .9
            if ("message" in row) return <Text key={`status-${parent ?? "root"}`} pl={indent + 1.7} py={.5} size="sm"
                hierarchy="tertiary" role={row.error ? "alert" : "status"}>{row.message}</Text>
            const {entry} = row
            const folder = "name" in entry
            const name = folder ? entry.name : entry.fileName
            const selected = folder ? entry.id === folderId :
                props.selection?.has(Number(entry.id.split("/").pop())) ?? (entry.id === fileId)
            const open = folder && expanded.has(entry.id)
            const available = !folder && entry.status === "COMMITTED" && (!entry.expiresAt || Date.parse(entry.expiresAt) > now)
            const details = folder ? name : `${name} · ${formatBytes(entry.byteSize)} · ${new Date(entry.updatedAt).toLocaleString()}`
            return <Flex key={entry.id} className={styles.entry} align="center" pl={indent}
                data-selected={selected && !folder} data-target={selected && folder}>
                <Button variant="none" flex={1} miw="0" justify="flex-start" paddingSize="xxs"
                    disabled={!folder && !!props.selection && (!available || props.accepts?.(entry.contentType) === false)}
                    aria-pressed={!folder && props.selection ? selected : undefined}
                    aria-current={selected && !props.selection ? "location" : undefined} aria-expanded={folder ? open : undefined}
                    aria-label={name} title={details} onClick={() => onOpen(entry, parent)}>
                    {folder ? <Icon icon={open ? "chevron-down" : "chevron-right"} size={13} flex="none"/>
                        : <Flex w="13px" flex="none">{null}</Flex>}
                    {folder ? <Icon icon={open ? "folder-open" : "folder"} size={17} flex="none"/>
                        : <StorageEntryIconComponent entry={entry}/>}
                    <Text size="md" className={styles.truncate}>{name}</Text>
                    {!folder && selected && props.selection && <Icon icon="check" size={16} flex="none"/>}
                    {!folder && !available && <Badge color="warning">{entry.status === "PENDING" ? "Pending" : "Expired"}</Badge>}
                    {!folder && available && entry.expiresAt && <Icon icon="clock" size={14} flex="none"
                        aria-label={`Expires ${new Date(entry.expiresAt).toLocaleString()}`}/>}
                </Button>
                {onAction && <StorageEntryMenuComponent expanded={open && !search.trim()} entry={entry} service={service} available={available} canCreate={canCreate}
                    onOpen={() => onOpen(entry, parent)} onAction={action => onAction(action, parent)}/>}
            </Flex>
        })}
    </Flex>
}
