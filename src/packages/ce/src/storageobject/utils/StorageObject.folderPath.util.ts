import type {StorageFolder, StorageFolderId} from "../services/StorageObject.types"

export const folderPath = (folders: Map<StorageFolderId, StorageFolder>, id?: StorageFolderId): StorageFolder[] => {
    const path: StorageFolder[] = []
    const visited = new Set<StorageFolderId>()
    for (const cursor = {id}; cursor.id && !visited.has(cursor.id);) {
        const folder = folders.get(cursor.id)
        if (!folder) break
        visited.add(cursor.id)
        path.unshift(folder)
        cursor.id = folder.parent?.id
    }
    return path
}
