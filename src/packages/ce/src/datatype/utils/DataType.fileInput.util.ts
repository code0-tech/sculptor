import type {NodeSchema, Schema} from "@code0-tech/triangulum"

// Older Triangulum versions expose stored FILE<M> as an object, and narrow its type
// to the entered literal. Match the complete runtime shape, including for empty lists.
export const fileInput = (schema?: NodeSchema | Schema) => {
    const input = schema && "schema" in schema ? schema.schema : schema
    if (!input || input.input !== "data" && input.input !== "list") return
    const items = input.input === "list" ? input.declaredItems ?? input.items : [input]
    if (items?.length !== 1 || items[0].input !== "data") return
    const {properties, type} = items[0]
    const fields = ["id", "fileName", "contentType", "size", "checksum"]
    if (!properties || !fields.every(key => Object.hasOwn(properties, key))) return
    if (Object.keys(properties).some(key => key !== "expiresAt" && !fields.includes(key))) return
    const mimetype = type?.match(/^FILE<["']([^"']+\/[^"']+)["']>$/)?.[1]
    return {...input, input: input.input === "list" ? "list-file" as const : "file" as const, mimetype}
}
