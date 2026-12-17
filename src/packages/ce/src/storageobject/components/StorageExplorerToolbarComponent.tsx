import React from "react"
import {Button, Flex, Icon, Input, Menu, MenuContent, MenuItem, MenuPortal, MenuTrigger, Text} from "@code0-tech/pictor"
import type {FileAction} from "../services/StorageObject.types"
import type {Sort} from "../utils/StorageObject.explorerRows.util"
import styles from "../pages/Files.module.scss"

interface Props {
    folder?: string
    canCreate: boolean
    loading: boolean
    search: string
    sort: Sort
    descending: boolean
    onSearch: (term: string) => void
    onSort: (sort: Sort) => void
    onRoot: () => void
    onRefresh: () => void
    onAction: (action: FileAction) => void
}

export const StorageExplorerToolbarComponent: React.FC<Props> = props => {
    const {folder, canCreate, loading, search, sort, descending, onAction, onRefresh, onRoot, onSearch, onSort} = props
    const [sorting, setSorting] = React.useState(false)
    const target = folder || "All files"
    return <>
        <Flex align="center" justify="space-between">
            <Text role="heading" aria-level={1} size="lg" pl={.5} style={{display: "flex", alignItems: "center", gap: ".5rem"}}>
                <Icon icon="files" size={18}/>Files
            </Text>
            <Flex align="center">
                {canCreate && <>
                    <Button aria-label="New folder" title={`New folder in ${target}`} variant="none" paddingSize="xxs"
                        onClick={() => onAction({kind: "create"})}><Icon icon="folder-plus" size={17}/></Button>
                    <Button aria-label="Upload" title={`Upload to ${target}`} variant="none" paddingSize="xxs"
                        onClick={() => onAction({kind: "upload", files: []})}><Icon icon="upload" size={17}/></Button>
                </>}
                <Button variant="none" title="Refresh" aria-label="Refresh" paddingSize="xxs" disabled={loading} onClick={onRefresh}>
                    <Icon icon="refresh" size={16}/>
                </Button>
                <Menu modal={false} open={sorting} onOpenChange={setSorting}>
                    <MenuTrigger asChild>
                        <Button variant="none" title="Sort files" aria-label="Sort files" paddingSize="xxs">
                            <Icon icon={descending ? "sort-descending" : "sort-ascending"} size={17}/>
                        </Button>
                    </MenuTrigger>
                    {sorting && <MenuPortal><MenuContent align="end">
                        {(["Name", "Size", "Modified"] as const).map(label =>
                            <MenuItem key={label} onSelect={() => onSort(label)}>
                                {label}{sort === label && <Icon icon={descending ? "arrow-down" : "arrow-up"} size={14}/>}
                            </MenuItem>)}
                    </MenuContent></MenuPortal>}
                </Menu>
            </Flex>
        </Flex>
        <Input type="search" aria-label="Search this folder" placeholder={`Search ${folder ?? "this folder"}`}
            left={<Icon icon="search" size={16}/>} value={search} onChange={event => onSearch(event.currentTarget.value)}/>
        <Flex align="center" miw="0" style={{gap: ".25rem"}}>
            <Button variant="none" paddingSize="xxs" onClick={onRoot} aria-label="All files" flex="none">
                <Text size="sm" hierarchy={folder ? "tertiary" : "secondary"}>All files</Text>
            </Button>
            {folder && <>
                <Icon icon="chevron-right" size={12} flex="none"/>
                <Text size="sm" hierarchy="secondary" title={folder} className={styles.truncate}>{folder}</Text>
            </>}
        </Flex>
    </>
}
