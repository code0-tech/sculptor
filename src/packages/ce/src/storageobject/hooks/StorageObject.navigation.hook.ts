import React from "react"
import {useSearchParams} from "next/navigation"
import type {StorageFolderId, StorageObjectId} from "../services/StorageObject.types"

export const useStorageNavigation = () => {
    const params = useSearchParams()
    const folder = params.get("folder")
    const file = params.get("file")
    const parent = params.has("in") ? params.get("in") : folder
    const folderId = folder && /^[1-9]\d*$/.test(folder) ? `gid://sagittarius/StorageFolder/${folder}` as StorageFolderId : undefined
    const fileId = file && /^[1-9]\d*$/.test(file) ? `gid://sagittarius/StorageObject/${file}` as StorageObjectId : undefined
    const previewParent = parent && /^[1-9]\d*$/.test(parent) ? `gid://sagittarius/StorageFolder/${parent}` as StorageFolderId : undefined
    const invalid = (folder !== null && !folderId) || (file !== null && !fileId) || (!!parent && !previewParent)

    // Next's native History integration keeps back/forward and bookmarks without a server navigation.
    const navigate = React.useCallback((target?: StorageFolderId, selected?: StorageObjectId,
        owner?: StorageFolderId, replace = false) => {
        const url = new URL(window.location.href)
        const query = url.searchParams
        for (const name of ["folder", "file", "in"]) query.delete(name)
        if (target) query.set("folder", target.split("/").pop()!)
        if (selected) query.set("file", selected.split("/").pop()!)
        if (selected && owner !== target) query.set("in", owner?.split("/").pop() ?? "")
        if (url.href === window.location.href) return
        if (replace) window.history.replaceState(null, "", url)
        else window.history.pushState(null, "", url)
    }, [])

    return {folderId, fileId, previewParent, invalid, navigate}
}
