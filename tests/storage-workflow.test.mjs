import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"
import {fileInput} from "../src/packages/ce/src/datatype/utils/DataType.fileInput.util.ts"
import {fileReferences} from "../src/packages/ce/src/storageobject/utils/StorageObject.references.util.ts"
import {workflowFile} from "../src/packages/ce/src/storageobject/utils/StorageObject.workflowFile.util.ts"

const aliases = registerHooks({
    resolve(name, context, next) {
        if (!name.startsWith("@edition/")) return next(name, context)
        return next(new URL("../src/packages/ce/src/" + name.slice(9) + ".ts", import.meta.url).href, context)
    }
})
const {executionFiles} = await import("../src/packages/ce/src/flow/utils/Flow.executionFiles.util.ts")
aliases.deregister()

const pdf = {id: 42, fileName: "Brief.pdf", contentType: "application/pdf", size: 143, checksum: "sha256:test"}

test("a project file and an upload produce the same runtime value without embedded content or URLs", () => {
    const expiresAt = "2026-10-10T12:00:00Z"
    const expected = {...pdf, expiresAt: Date.parse(expiresAt)}
    assert.deepEqual(workflowFile({...pdf, id: "gid://sagittarius/StorageObject/42", byteSize: "143", expiresAt,
        downloadUrl: "/download", blob: "bytes"}), expected)
    assert.deepEqual(workflowFile({id: 42, file_name: pdf.fileName, content_type: pdf.contentType,
        byte_size: 143, checksum: pdf.checksum, expires_at: expiresAt}), expected)
    assert.throws(() => workflowFile({...pdf, id: "gid://sagittarius/StorageObject/9007199254740993", byteSize: "143"}))
})

test("recognizes the stored FILE shape and lists without converting arbitrary objects to pickers", () => {
    const properties = Object.fromEntries([...Object.keys(pdf), "expiresAt"].map(key => [key, {}]))
    const input = {input: "data", properties, type: 'FILE<"application/pdf">'}
    assert.equal(fileInput({schema: input}).input, "file")
    assert.equal(fileInput(input).mimetype, "application/pdf")
    assert.equal(fileInput({input: "list", items: [], declaredItems: [input]}).input, "list-file")
    assert.equal(fileInput({...input, properties: {fileName: {}}}), undefined)
    assert.equal(fileInput({...input, properties: {...properties, unrelated: {}}}), undefined)
    assert.equal(fileInput({input: "list", declaredItems: [input, {input: "text"}]}), undefined)
})

test("finds nested files and rejects links, malformed references and embedded base64 values", () => {
    const obj = {array: [{attachments: [pdf]}]}
    obj.self = obj
    assert.deepEqual(fileReferences([obj, "https://example.invalid/a.pdf", {...pdf, id: 0}, {...pdf, size: -1},
        {...pdf, id: "42"}, {...pdf, size: 0.1}, {...pdf, checksum: null}, {...pdf, expiresAt: "yesterday"},
        {valueType: "base64", fileName: pdf.fileName, value: ""}]), [pdf])
})

test("merges inputs, intermediate results and saved outputs by ID across a run", () => {
    const copy = {...pdf, id: 43}
    const saved = {...pdf, id: 44}
    const result = {input: {uploads: [pdf]}, nodeResults: {nodes: [
        {parameterResults: [{value: pdf}], success: {__typename: "RawValue", value: {file: copy}}},
        {parameterResults: [{value: [copy]}], success: {__typename: "RawValue", value: "/Exports/Brief.pdf"}}
    ]}, success: "/Exports/Brief.pdf"}
    assert.deepEqual(executionFiles(result, [copy, saved]), [
        {file: pdf, input: true, output: false},
        {file: copy, input: false, output: true},
        {file: saved, input: false, output: true}
    ])
    assert.deepEqual(executionFiles({input: [pdf], success: pdf}, []), [{file: pdf, input: true, output: true}])
    assert.deepEqual(executionFiles({error: {message: "failed"}}, []), [])
})
