import React from "react"
import type {StorageObject} from "../services/StorageObject.types"

// Re-render the list or preview at its next deadline, including after a long browser sleep.
export const useStorageExpiry = (files: StorageObject[]) => {
    const [now, setNow] = React.useState(() => Date.now())
    const next = React.useMemo(() => files.reduce((earliest, file) => {
        const expiry = file.expiresAt ? Date.parse(file.expiresAt) : Infinity
        return expiry > now && expiry < earliest ? expiry : earliest
    }, Infinity), [files, now])

    React.useEffect(() => {
        if (!Number.isFinite(next)) return
        const delay = Math.min(Math.max(0, next - Date.now()), 2_147_483_647)
        const timer = window.setTimeout(() => setNow(Date.now()), delay)
        return () => window.clearTimeout(timer)
    }, [next, now])

    return now
}
