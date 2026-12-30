import React from "react"

/**
 * Keeps the previous view on screen until the next one has its data, so a fast request
 * never flashes a loading state. After `delay` a slow request shows the new view anyway.
 */
export const useStorageSettled = <T>(value: T, ready: boolean, delay = 300): T => {
    const [shown, setShown] = React.useState(value)
    const [late, setLate] = React.useState(false)
    const settled = ready || late
    if (ready && late) setLate(false)
    if (settled && shown !== value) setShown(value)

    // The value stays out of the dependencies. Typing in search must not restart the wait.
    React.useEffect(() => {
        if (ready) return
        const timer = window.setTimeout(() => setLate(true), delay)
        return () => window.clearTimeout(timer)
    }, [delay, ready])

    return settled ? value : shown
}
