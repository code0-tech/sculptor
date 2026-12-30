import React from "react"
import {Badge, Button, Flex, Icon, Text} from "@code0-tech/pictor"
import type {Entry, FolderFiles, StorageFolder, StorageFolderId} from "../services/StorageObject.types"
import {StorageEntryIconComponent} from "../components/StorageEntryIconComponent"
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
    search: string
    sort: Sort
    descending: boolean
    onOpen: (entry: Entry, parent?: StorageFolderId) => void
    selection: ReadonlySet<number>
    accepts?: (contentType: string) => boolean
}

export const StorageObjectListView: React.FC<Props> = props => {
    const {tree, files, expanded, folderId, errors, search, sort, descending, onOpen} = props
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
                props.selection.has(Number(entry.id.split("/").pop()))
            const open = folder && expanded.has(entry.id)
            const available = !folder && entry.status === "COMMITTED" && (!entry.expiresAt || Date.parse(entry.expiresAt) > now)
            const details = folder ? name : `${name} · ${formatBytes(entry.byteSize)} · ${new Date(entry.updatedAt).toLocaleString()}`
            return <Flex key={entry.id} className={styles.entry} align="center" pl={indent}
                data-selected={selected && !folder} data-target={selected && folder}>
                <Button variant="none" flex={1} miw="0" justify="flex-start" paddingSize="xxs"
                    disabled={!folder && (!available || props.accepts?.(entry.contentType) === false)}
                    aria-pressed={!folder ? selected : undefined}
                    aria-current={selected && folder ? "location" : undefined} aria-expanded={folder ? open : undefined}
                    aria-label={name} title={details} onClick={() => onOpen(entry, parent)}>
                    {folder ? <Icon icon={open ? "chevron-down" : "chevron-right"} size={13} flex="none"/>
                        : <Flex w="13px" flex="none">{null}</Flex>}
                    {folder ? <Icon icon={open ? "folder-open" : "folder"} size={17} flex="none"/>
                        : <StorageEntryIconComponent entry={entry}/>}
                    <Text size="md" className={styles.truncate}>{name}</Text>
                    {!folder && selected && <Icon icon="check" size={16} flex="none"/>}
                    {!folder && !available && <Badge color="warning">{entry.status === "PENDING" ? "Pending" : "Expired"}</Badge>}
                    {!folder && available && entry.expiresAt && <Icon icon="clock" size={14} flex="none"
                        aria-label={`Expires ${new Date(entry.expiresAt).toLocaleString()}`}/>}
                </Button>
            </Flex>
        })}
    </Flex>
}
