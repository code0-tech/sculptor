import React from "react"
import type {PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask} from "pdfjs-dist"
import {Button, Flex, Icon, Text} from "@code0-tech/pictor"
import preview from "../views/StorageObjectPreview.module.scss"

interface Props {
    file: Blob
    onError: () => void
}

export const StoragePdfComponent: React.FC<Props> = ({file, onError}) => {
    const container = React.useRef<HTMLDivElement>(null)
    const canvas = React.useRef<HTMLCanvasElement>(null)
    const [pdf, setPdf] = React.useState<PDFDocumentProxy>()
    const [page, setPage] = React.useState(1)
    const [zoom, setZoom] = React.useState(1)
    const [size, setSize] = React.useState({width: 0, height: 0})

    React.useEffect(() => {
        const pending: {timer?: number} = {}
        const observer = new ResizeObserver(([entry]) => {
            const {width, height} = entry.contentRect
            window.clearTimeout(pending.timer)
            // Redraw once a panel resize settles instead of rasterizing every intermediate size.
            pending.timer = window.setTimeout(() => setSize({width, height}), 65)
        })
        observer.observe(container.current!)
        return () => {
            window.clearTimeout(pending.timer)
            observer.disconnect()
        }
    }, [])

    React.useEffect(() => {
        const controller = new AbortController()
        const task: {current?: PDFDocumentLoadingTask} = {}
        Promise.all([import("pdfjs-dist"), file.arrayBuffer()]).then(async ([library, data]) => {
            if (controller.signal.aborted) return
            library.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()
            task.current = library.getDocument({data, isEvalSupported: false, maxImageSize: 24_000_000})
            const result = await task.current.promise
            if (!controller.signal.aborted) setPdf(result)
        }).catch(() => {
            if (!controller.signal.aborted) onError()
        })
        return () => {
            controller.abort()
            void task.current?.destroy()
        }
    }, [file, onError])

    React.useEffect(() => {
        if (!pdf || !size.width || !size.height) return
        const controller = new AbortController()
        const task: {current?: RenderTask} = {}
        pdf.getPage(page).then(async sheet => {
            if (controller.signal.aborted || !canvas.current) return
            const element = canvas.current
            const base = sheet.getViewport({scale: 1})
            const target = Math.floor(Math.min(size.width, size.height * base.width / base.height) * zoom)
            const scale = Math.min(target * Math.min(devicePixelRatio, 2) / base.width,
                Math.sqrt(16_000_000 / (base.width * base.height)))
            const viewport = sheet.getViewport({scale})
            element.width = Math.ceil(viewport.width)
            element.height = Math.ceil(viewport.height)
            element.style.width = `${target}px`
            task.current = sheet.render({canvas: element, viewport})
            await task.current.promise
            if (!controller.signal.aborted) container.current?.scrollTo(0, 0)
        }).catch(() => {
            if (!controller.signal.aborted) onError()
        })
        return () => {
            controller.abort()
            task.current?.cancel()
        }
    }, [pdf, page, zoom, size, onError])

    return <Flex w="100%" h="100%" mih="0" miw="0" style={{flexDirection: "column", gap: ".75rem"}}>
        <Flex flex={1} mih="0" miw="0" ref={container} className={preview.paper} tabIndex={0}>
            {!pdf && <Text role="status" style={{margin: "auto"}}>Opening PDF…</Text>}
            {pdf && <canvas ref={canvas} aria-label={`PDF page ${page}`}/>}
        </Flex>
        {pdf && <Flex className={preview.controls} align="center" justify="center">
            <Button aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
                <Icon icon="chevron-left" size={16}/>
            </Button>
            <Text aria-live="polite" size="md">{page} / {pdf.numPages}</Text>
            <Button aria-label="Next page" disabled={page === pdf.numPages} onClick={() => setPage(page + 1)}>
                <Icon icon="chevron-right" size={16}/>
            </Button>
            <Button aria-label="Zoom out" disabled={zoom <= .5} onClick={() => setZoom(zoom - .25)}>
                <Icon icon="minus" size={16}/>
            </Button>
            <Button title="Fit page" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Button>
            <Button aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom(zoom + .25)}>
                <Icon icon="plus" size={16}/>
            </Button>
        </Flex>}
    </Flex>
}
