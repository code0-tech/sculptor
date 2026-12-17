import type {Entry, FolderFiles, StorageFolder, StorageFolderId} from "../services/StorageObject.types"

export type Sort = "Name" | "Size" | "Modified"
export type ExplorerRow = {level: number, parent?: StorageFolderId} & (
    {entry: Entry} | {message: string, error?: boolean}
)

interface Options {
    tree: Map<StorageFolderId, StorageFolder>
    files: FolderFiles
    errors: Map<StorageFolderId, string>
    expanded: Set<StorageFolderId>
    folderId?: StorageFolderId
    search: string
    sort: Sort
    descending: boolean
}

export const explorerRows = ({tree, files, errors, expanded, folderId, search, sort, descending}: Options) => {
    const term = search.trim().toLocaleLowerCase()
    const children = new Map<StorageFolderId | undefined, StorageFolder[]>()
    const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: "base"})
    const name = (entry: Entry) => "name" in entry ? entry.name : entry.fileName
    for (const folder of tree.values()) {
        const parent = folder.parent?.id
        if (!children.has(parent)) children.set(parent, [])
        children.get(parent)!.push(folder)
    }
    const compare = (a: Entry, b: Entry) => {
        if (sort === "Modified") return Date.parse(a.updatedAt) - Date.parse(b.updatedAt)
        if (sort === "Size" && "byteSize" in a && "byteSize" in b) return Number(a.byteSize) - Number(b.byteSize)
        return collator.compare(name(a), name(b))
    }
    const rows: ExplorerRow[] = []
    const stack: ExplorerRow[] = []
    const add = (parent: StorageFolderId | undefined, level: number) => {
        const entries: Entry[] = [...children.get(parent) ?? [], ...files.get(parent) ?? []]
        const visible = entries.filter(entry => !term || name(entry).toLocaleLowerCase().includes(term))
        const message = parent && errors.get(parent)
        if (message) stack.push({parent, level, message, error: true})
        else if (!files.has(parent)) stack.push({parent, level, message: "Loading…"})
        else if (!visible.length) stack.push({parent, level, message: term ? "No matches in this folder" : "Empty folder"})
        visible.sort((a, b) => {
            if (("name" in a) !== ("name" in b)) return "name" in a ? -1 : 1
            return (descending ? -1 : 1) * compare(a, b)
        })
        for (const entry of visible.reverse()) stack.push({level, parent, entry})
    }
    add(term ? folderId : undefined, 0)
    while (stack.length) {
        const row = stack.pop()!
        rows.push(row)
        if (term || !("entry" in row) || !("name" in row.entry)) continue
        if (expanded.has(row.entry.id)) add(row.entry.id, row.level + 1)
    }
    return rows
}
