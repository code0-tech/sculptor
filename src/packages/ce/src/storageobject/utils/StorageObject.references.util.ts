import type {WorkflowFile} from "../services/StorageObject.types"

// Walk literal values and nested records without interpreting arbitrary strings as files.
export const fileReferences = (value: unknown) => {
    const found: WorkflowFile[] = []
    const seen = new Set<object>()
    const stack = [value]
    while (stack.length) {
        const item = stack.pop()
        if (!item || typeof item !== "object" || seen.has(item)) continue
        seen.add(item)
        const candidate = item as Partial<WorkflowFile>
        if (typeof candidate.id === "number" && Number.isSafeInteger(candidate.id) && candidate.id > 0 &&
            typeof candidate.fileName === "string" && candidate.fileName &&
            typeof candidate.contentType === "string" && typeof candidate.checksum === "string" &&
            typeof candidate.size === "number" && Number.isSafeInteger(candidate.size) && candidate.size >= 0 &&
            (candidate.expiresAt == null || Number.isFinite(candidate.expiresAt))) {
            found.push(candidate as WorkflowFile)
            continue
        }
        for (const child of Object.values(item).reverse()) stack.push(child)
    }
    return found
}
