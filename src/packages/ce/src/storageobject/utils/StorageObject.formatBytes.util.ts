export const formatBytes = (value: number | string) => {
    const bytes = Number(value)
    const units = ["B", "KB", "MB", "GB", "TB"]
    const index = bytes > 0 ? Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024))) : 0
    return `${Number((bytes / 1024 ** index).toFixed(1))} ${units[index]}`
}
