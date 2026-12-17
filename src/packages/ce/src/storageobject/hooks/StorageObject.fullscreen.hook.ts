import React from "react"

export const useStorageFullscreen = (onClose: () => void) => {
    const viewer = React.useRef<HTMLDivElement>(null)
    const [expanded, setExpanded] = React.useState(false)

    const exit = React.useCallback(() => {
        if (document.fullscreenElement === viewer.current && document.fullscreenElement) {
            void document.exitFullscreen().catch(() => setExpanded(false))
            return
        }
        setExpanded(false)
    }, [])

    const toggle = React.useCallback(async () => {
        if (expanded) return exit()
        const element = viewer.current
        if (!element) return
        // Embedded browsers can disable fullscreen even if the API is present.
        if (!document.fullscreenEnabled || !element.requestFullscreen) return setExpanded(true)
        try {
            await element.requestFullscreen()
        } catch {
            if (viewer.current === element) setExpanded(true)
        }
    }, [expanded, exit])

    React.useEffect(() => {
        const sync = () => setExpanded(!!viewer.current && document.fullscreenElement === viewer.current)
        const escape = (event: KeyboardEvent) => {
            if ((event.defaultPrevented && !expanded) || event.key !== "Escape" || event.isComposing || event.repeat) return
            if (document.querySelector('[role="menu"]')) return
            const dialog = document.querySelector('[role="dialog"]')
            if (dialog && (!expanded || !dialog.contains(viewer.current))) return
            if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]')) return
            event.preventDefault()
            if (expanded) return exit()
            onClose()
        }
        document.addEventListener("fullscreenchange", sync)
        window.addEventListener("keydown", escape)
        return () => {
            document.removeEventListener("fullscreenchange", sync)
            window.removeEventListener("keydown", escape)
        }
    }, [expanded, exit, onClose])

    return {viewer, expanded, toggle}
}
