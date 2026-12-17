// Treat markup and source files as plain text. Never embed an uploaded document as executable HTML.
export const previewType = (contentType: string) => {
    const mime = contentType.split(";")[0].trim().toLowerCase()
    if (mime === "application/pdf") return "pdf"
    if (/^image\/(png|jpeg|webp|gif|avif|bmp)$/.test(mime)) return "image"
    if (mime.startsWith("text/") || /^(application\/(.*\+)?(json|xml)|application\/(javascript|yaml)|image\/svg\+xml)$/.test(mime)) return "text"
    if (mime.startsWith("video/")) return "video"
    if (mime.startsWith("audio/")) return "audio"
    return null
}
