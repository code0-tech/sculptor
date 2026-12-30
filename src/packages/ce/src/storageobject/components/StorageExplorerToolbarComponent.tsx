import React from "react"
import {Button, ButtonGroup, Flex, Icon, Input, Menu, MenuContent, MenuItem, MenuLabel, MenuPortal, MenuTrigger, Text} from "@code0-tech/pictor"
import type {FileAction} from "../services/StorageObject.types"
import type {Sort} from "../utils/StorageObject.explorerRows.util"

interface Props {
    folder?: string
    canCreate: boolean
    loading: boolean
    search: string
    sort: Sort
    descending: boolean
    onSearch: (term: string) => void
    onSort: (sort: Sort) => void
    onRefresh: () => void
    onAction: (action: FileAction) => void
}

export const StorageExplorerToolbarComponent: React.FC<Props> = props => {
    const {folder, canCreate, loading, search, sort, descending, onAction, onRefresh, onSearch, onSort} = props
    const [sorting, setSorting] = React.useState(false)
    const target = folder || "All files"
    return <Flex align="center" justify="space-between" style={{gap: ".7rem"}}>
        <Text role="heading" aria-level={1} size="lg" hierarchy="secondary">Files</Text>
        <Flex align="center" miw="0" style={{gap: ".7rem"}}>
            <Input type="search" aria-label="Search this folder" placeholder={`Search ${folder ?? "files"}`}
                left={<Icon icon="search" size={13}/>} value={search} onChange={event => onSearch(event.currentTarget.value)}/>
            <ButtonGroup>
                <Button disabled={!canCreate} aria-label="Upload" title={`Upload to ${target}`} variant="none" paddingSize="xxs"
                    onClick={() => onAction({kind: "upload", files: []})}><Icon icon="upload" size={13}/></Button>
                <Button disabled={!canCreate} aria-label="New folder" title={`New folder in ${target}`} variant="none" paddingSize="xxs"
                    onClick={() => onAction({kind: "create"})}><Icon icon="folder-plus" size={13}/></Button>
                <Menu modal={false} open={sorting} onOpenChange={setSorting}>
                    <MenuTrigger asChild>
                        <Button variant="none" title="Sort files" aria-label="Sort files" paddingSize="xxs">
                            <Icon icon="arrows-sort" size={13}/>
                        </Button>
                    </MenuTrigger>
                    {sorting && <MenuPortal><MenuContent align="end" sideOffset={8}>
                        <MenuLabel>Sort by</MenuLabel>
                        {(["Name", "Size", "Modified"] as const).map(label =>
                            <MenuItem key={label} onSelect={() => onSort(label)}>
                                <Icon icon={descending ? "arrow-down" : "arrow-up"} size={13}
                                    color={sort === label ? undefined : "transparent"}/>
                                {label}
                            </MenuItem>)}
                    </MenuContent></MenuPortal>}
                </Menu>
                <Button variant="none" title="Refresh" aria-label="Refresh" paddingSize="xxs" disabled={loading} onClick={onRefresh}>
                    <Icon icon="refresh" size={13}/>
                </Button>
            </ButtonGroup>
        </Flex>
    </Flex>
}
