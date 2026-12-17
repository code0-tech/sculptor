import React from "react"
import {Button, Flex, Icon, Text} from "@code0-tech/pictor"
import {StorageFolder, StorageFolderId} from "../services/StorageObject.types"
import {folderPath} from "../utils/StorageObject.folderPath.util"
import styles from "../pages/Files.module.scss"

interface Props {
    tree: Map<StorageFolderId, StorageFolder>
    current?: StorageFolderId
    exclude?: StorageFolderId
    disabled?: boolean
    onSelect: (id?: StorageFolderId) => void
}

export const StorageFolderTreeComponent: React.FC<Props> = ({tree, current, onSelect, exclude, disabled}) => {
    const [collapsed, setCollapsed] = React.useState<Set<StorageFolderId>>(new Set())
    const children = React.useMemo(() => {
        const result = new Map<StorageFolderId | undefined, StorageFolder[]>()
        const sorted = Array.from(tree.values()).sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}))
        for (const folder of sorted) {
            if (folder.id === exclude) continue
            const parent = folder.parent?.id
            if (!result.has(parent)) result.set(parent, [])
            result.get(parent)!.push(folder)
        }
        return result
    }, [tree, exclude])
    const visible = React.useMemo(() => {
        const rows: {item: StorageFolder, level: number}[] = []
        const queue = (children.get(undefined) ?? []).map(item => ({item, level: 0})).reverse()
        while (queue.length) {
            const row = queue.pop()!
            rows.push(row)
            if (collapsed.has(row.item.id)) continue
            const nested = children.get(row.item.id) ?? []
            queue.push(...nested.map(item => ({item, level: row.level + 1})).reverse())
        }
        return rows
    }, [children, collapsed])
    const toggle = React.useCallback((id: StorageFolderId) => {
        setCollapsed(previous => {
            const next = new Set(previous)
            if (!next.delete(id)) next.add(id)
            return next
        })
    }, [])

    return <Flex role="navigation" aria-label="Folders" className={styles.tree}>
        <Button variant={current ? "none" : "normal"} w="100%" justify="flex-start" active={!current} disabled={disabled}
            onClick={() => onSelect()} aria-current={!current ? "location" : undefined}>
            <Icon icon="folders" size={16}/> <Text size="md">All files</Text>
        </Button>
        {visible.map(({item, level}) => <Flex align="center" key={item.id} pl={Math.min(level, 8) * .85}>
            {children.has(item.id) && <Button variant="none" paddingSize="xxs" w="1.5rem" disabled={disabled}
                aria-label={`Toggle ${item.name}`} aria-expanded={!collapsed.has(item.id)} onClick={() => toggle(item.id)}>
                <Icon size={14} icon={collapsed.has(item.id) ? "chevron-right" : "chevron-down"}/>
            </Button>}
            <Button variant={item.id === current ? "normal" : "none"} active={item.id === current} justify="flex-start" ml={children.has(item.id) ? 0 : 1.5}
                flex={1} miw="0" disabled={disabled} onClick={() => onSelect(item.id)}
                aria-current={item.id === current ? "location" : undefined}
                title={folderPath(tree, item.id).map(folder => folder.name).join(" / ")}>
                <Icon icon={item.id === current ? "folder-open" : "folder"} size={16} flex="none"/>
                <Text size="md" className={styles.truncate}>{item.name}</Text>
            </Button>
        </Flex>)}
    </Flex>
}
