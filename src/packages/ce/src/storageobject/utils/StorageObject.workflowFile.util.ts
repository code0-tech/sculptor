import type {StorageObject, StorageObjectUploadResponse, WorkflowFile} from "../services/StorageObject.types"

// Runtime FILE values hold the numeric storage ID and a metadata snapshot, never a signed URL.
export const workflowFile = (file: StorageObject | StorageObjectUploadResponse): WorkflowFile => {
    const stored = "fileName" in file
    const id = stored ? Number(file.id.split("/").pop()) : file.id
    const size = Number(stored ? file.byteSize : file.byte_size)
    const expires = stored ? file.expiresAt : file.expires_at
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(size) || size < 0) {
        throw new Error("This file cannot be represented by the workflow runtime.")
    }
    return {
        id,
        fileName: stored ? file.fileName : file.file_name,
        contentType: stored ? file.contentType : file.content_type,
        size,
        checksum: file.checksum ?? "",
        ...(expires ? {expiresAt: Date.parse(expires)} : {})
    }
}
