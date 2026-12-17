import React from "react"
import {Icon} from "@code0-tech/pictor"
import {Entry} from "../services/StorageObject.types"

export const StorageEntryIconComponent: React.FC<{entry: Entry}> = ({entry}) => {
    const icon = React.useMemo(() => {
        if ("name" in entry) return "folder-filled"
        const mime = entry.contentType.toLowerCase().split(";")[0]
        if (mime === "application/pdf") return "file-type-pdf"
        if (mime.startsWith("image/")) return "photo"
        if (mime === "text/csv" || mime.includes("sheet")) return "table"
        if (mime.includes("json")) return "braces"
        if (mime.startsWith("text/")) return "file-text"
        if (mime.includes("zip")) return "file-zip"
        if (mime.startsWith("video/")) return "video"
        if (mime.startsWith("audio/")) return "music"
        return "file"
    }, [entry])
    return <Icon icon={icon} size={18} flex="none"/>
}
