import React from "react"
import {Badge, Button, Icon, Text} from "@code0-tech/pictor"
import type {Entry, FileAction, FolderFiles, StorageFolder, StorageFolderId} from "../services/StorageObject.types"
import type {StorageObjectService} from "../services/StorageObject.service"
import {StorageEntryArtComponent} from "../components/StorageEntryArtComponent"
import {StorageEntryMenuComponent} from "../components/StorageEntryMenuComponent"
import {useStorageExpiry} from "../hooks/StorageObject.expiry.hook"
import {explorerRows, type Sort} from "../utils/StorageObject.explorerRows.util"
import {folderPath} from "../utils/StorageObject.folderPath.util"
import {formatBytes} from "../utils/StorageObject.formatBytes.util"
import styles from "../components/StorageGrid.module.scss"

interface Props {
    tree: Map<StorageFolderId, StorageFolder>
    files: FolderFiles
    errors: Map<StorageFolderId, string>
    folderId?: StorageFolderId
    service: StorageObjectService
    canCreate: boolean
    search: string
    sort: Sort
    descending: boolean
    leaving: boolean
    empty: React.ReactNode
    onFolder: (id?: StorageFolderId) => void
    onOpen: (entry: Entry) => void
    onAction: (action: FileAction) => void
}

export const StorageObjectGridView: React.FC<Props> = props => {
    const {tree, files, errors, folderId, service, canCreate, search, sort, descending, leaving, empty, onFolder, onOpen, onAction} = props
    const path = React.useMemo(() => folderPath(tree, folderId), [tree, folderId])
    // The same rows as the tree, limited to the current folder, so order and search always agree.
    const rows = React.useMemo(() => explorerRows({tree, files, errors, search, sort, descending, folderId,
        expanded: new Set(path.map(folder => folder.id))}).filter(row => row.parent === folderId),
        [tree, files, errors, search, sort, descending, folderId, path])
    const entries = React.useMemo(() => rows.flatMap(row => "entry" in row ? [row.entry] : []), [rows])
    const status = rows.find(row => "message" in row)
    const now = useStorageExpiry(React.useMemo(() => entries.filter(entry => "fileName" in entry), [entries]))
    const isEmpty = !entries.length && files.has(folderId) && !search.trim()

    return <div className={styles.panel} role="region" aria-label="Folder contents" inert={leaving}>
        <nav className={styles.path} aria-label="Folder path">
            <Button variant="none" paddingSize="xxs" onClick={() => onFolder()}>
                <Text size="md" hierarchy={folderId ? "tertiary" : "primary"}>All files</Text>
            </Button>
            {path.map(folder => <React.Fragment key={folder.id}>
                <Icon icon="chevron-right" size={13}/>
                <Button variant="none" paddingSize="xxs" onClick={() => onFolder(folder.id)}
                    aria-current={folder.id === folderId ? "location" : undefined}>
                    <Text size="md" hierarchy={folder.id === folderId ? "primary" : "tertiary"}>{folder.name}</Text>
                </Button>
            </React.Fragment>)}
        </nav>
        {isEmpty ? empty : status && "message" in status && <Text size="md" hierarchy="tertiary" pl={.35}
            role={status.error ? "alert" : "status"}>{status.message}</Text>}
        {!!entries.length && <div className={styles.grid}>
            {entries.map(entry => {
                const file = "fileName" in entry ? entry : undefined
                const name = "name" in entry ? entry.name : entry.fileName
                const available = file?.status === "COMMITTED" && (!file.expiresAt || Date.parse(file.expiresAt) > now)
                const details = file ? `${name} · ${formatBytes(file.byteSize)} · ${new Date(file.updatedAt).toLocaleString()}` : name
                return <div key={entry.id} className={styles.item}>
                    <button type="button" className={styles.open} data-entry={entry.id} aria-label={name} title={details}
                        onClick={() => onOpen(entry)}>
                        <StorageEntryArtComponent entry={entry}/>
                        <Text size="md" className={styles.name}>{name}</Text>
                        {file && !available && <Badge color="warning">{file.status === "PENDING" ? "Pending" : "Expired"}</Badge>}
                    </button>
                    <StorageEntryMenuComponent entry={entry} service={service} available={available} canCreate={canCreate}
                        onOpen={() => onOpen(entry)} onAction={onAction}/>
                </div>
            })}
        </div>}
    </div>
}
