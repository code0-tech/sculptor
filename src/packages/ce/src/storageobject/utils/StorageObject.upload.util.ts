import type {StorageObjectUploadResponse} from "../services/StorageObject.types"

interface UploadOptions {
    file: File
    projectId: string
    folderId?: string
    expiresAt?: string
    session?: string | null
    onProgress?: (percent: number) => void
    signal?: AbortSignal
}

export const uploadStorageObject = (options: UploadOptions): Promise<StorageObjectUploadResponse> => {
    const {file, projectId, folderId, expiresAt, session, onProgress, signal} = options
    return new Promise((resolve, reject) => {
        if (!session) return reject(new Error("Sign in again before uploading."))
        if (signal?.aborted) return reject(new Error("Upload cancelled."))
        const form = new FormData()
        form.append("project_id", projectId)
        if (folderId) form.append("folder_id", folderId)
        if (file.webkitRelativePath) form.append("relative_path", file.webkitRelativePath)
        if (expiresAt) form.append("expires_at", new Date(expiresAt).toISOString())
        form.append("attachment", file, file.name)

        const xhr = new XMLHttpRequest()
        const abort = () => xhr.abort()
        signal?.addEventListener("abort", abort, {once: true})
        xhr.open("POST", "/storage_objects/upload")
        xhr.setRequestHeader("Authorization", `Session ${session}`)
        xhr.responseType = "json"
        xhr.upload.onprogress = event => {
            if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 100))
        }
        xhr.onloadend = () => signal?.removeEventListener("abort", abort)
        xhr.onerror = () => reject(new Error("Network error during upload."))
        xhr.onabort = () => reject(new Error("Upload cancelled."))
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.file_name) return resolve(xhr.response)
            reject(new Error(xhr.response?.message ?? `Upload failed (${xhr.status}).`))
        }
        xhr.send(form)
    })
}
