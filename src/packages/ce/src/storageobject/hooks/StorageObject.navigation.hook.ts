import React from "react"
import {useSearchParams} from "next/navigation"
import type {StorageFolderId, StorageObjectId} from "../services/StorageObject.types"

export const useStorageNavigation = () => {
    const params = useSearchParams()
    const folder = params.get("folder")
    const file = params.get("file")
    const folderId = folder && /^[1-9]\d*$/.test(folder) ? `gid://sagittarius/StorageFolder/${folder}` as StorageFolderId : undefined
    const fileId = file && /^[1-9]\d*$/.test(file) ? `gid://sagittarius/StorageObject/${file}` as StorageObjectId : undefined
    const invalid = (folder !== null && !folderId) || (file !== null && !fileId)

    // Next's native History integration keeps back/forward and bookmarks without a server navigation.
    const navigate = React.useCallback((target?: StorageFolderId, selected?: StorageObjectId, replace = false) => {
        const url = new URL(window.location.href)
        const query = url.searchParams
        for (const name of ["folder", "file"]) query.delete(name)
        if (target) query.set("folder", target.split("/").pop()!)
        if (selected) query.set("file", selected.split("/").pop()!)
        if (url.href === window.location.href) return
        if (replace) window.history.replaceState(null, "", url)
        else window.history.pushState(null, "", url)
    }, [])

    return {folderId, fileId, invalid, navigate}
}
