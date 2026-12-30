import React from "react"
import {Icon, type IconString} from "@code0-tech/pictor"
import type {Entry} from "../services/StorageObject.types"
import styles from "./StorageGrid.module.scss"

export const StorageEntryArtComponent: React.FC<{entry: Entry}> = ({entry}) => {
    const glyph = React.useMemo<IconString | undefined>(() => {
        if ("name" in entry) return undefined
        const mime = entry.contentType.toLowerCase().split(";")[0]
        if (mime.startsWith("image/")) return "photo"
        if (mime.startsWith("video/")) return "video"
        if (mime.startsWith("audio/")) return "music"
        if (mime === "text/csv" || mime.includes("sheet")) return "table"
        if (mime.includes("json")) return "braces"
        if (mime.includes("zip")) return "archive"
        return "align-left"
    }, [entry])

    if ("name" in entry) return <svg className={styles.art} viewBox="0 0 48 48" aria-hidden="true">
        <path className={styles.back} d="M4 12a4 4 0 0 1 4-4h9.5a4 4 0 0 1 2.9 1.2L24 13h16a4 4 0 0 1 4 4v8H4z"/>
        <rect className={styles.front} x="4" y="16" width="40" height="25" rx="4"/>
    </svg>
    return <span className={styles.art}>
        <svg viewBox="0 0 48 48" aria-hidden="true">
            <path className={styles.front} d="M13 3h15l12 12v26a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z"/>
            <path className={styles.fold} d="M28 3l12 12h-9a3 3 0 0 1-3-3z"/>
        </svg>
        <span className={styles.glyph}>
            {entry.contentType.toLowerCase().startsWith("application/pdf") ? "PDF" : glyph && <Icon icon={glyph} size={18} color="#fff"/>}
        </span>
    </span>
}
