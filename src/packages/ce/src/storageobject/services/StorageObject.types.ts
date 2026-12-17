// Temporary until the published Sagittarius types include project storage.
export type StorageObjectId = `gid://sagittarius/StorageObject/${number}`
export type StorageFolderId = `gid://sagittarius/StorageFolder/${number}`

interface StorageEntry {
    createdAt: string
    updatedAt: string
    userAbilities: {
        deleteStorageObject: boolean
        updateStorageObject: boolean
    }
}

export interface StorageObject extends StorageEntry {
    id: StorageObjectId
    fileName: string
    contentType: string
    byteSize: number | string
    checksum?: string | null
    status: "PENDING" | "COMMITTED"
    origin: "USER_UPLOAD" | "EXECUTION_OUTPUT"
    expiresAt?: string | null
}

export interface StorageFolder extends StorageEntry {
    id: StorageFolderId
    name: string
    parent?: {id: StorageFolderId} | null
}

export type Entry = StorageFolder | StorageObject
export type FileAction =
    | {kind: "create"}
    | {kind: "rename" | "move" | "delete", entry: Entry}
    | {kind: "expiry" | "copy", entry: StorageObject}
    | {kind: "upload", files: File[]}

export type FolderFiles = Map<StorageFolderId | undefined, StorageObject[]>

export interface StorageObjectListResult {
    folders: StorageFolder[]
    objects: StorageObject[]
    canCreate: boolean
}

export interface WorkflowFile {
    id: number
    fileName: string
    contentType: string
    size: number
    checksum: string
    expiresAt?: number
}

export interface StorageObjectUploadResponse {
    id: number
    byte_size: number
    content_type: string
    checksum: string | null
    file_name: string
    path: string
    expires_at: string | null
}
