import assert from "node:assert/strict"
import test from "node:test"
import {folderPath} from "../src/packages/ce/src/storageobject/utils/StorageObject.folderPath.util.ts"
import {formatBytes} from "../src/packages/ce/src/storageobject/utils/StorageObject.formatBytes.util.ts"
import {previewType} from "../src/packages/ce/src/storageobject/utils/StorageObject.previewType.util.ts"
import {uploadStorageObject} from "../src/packages/ce/src/storageobject/utils/StorageObject.upload.util.ts"

test("breadcrumbs show ancestors in order, even with repeated folder names", () => {
    const parent = {id: "a", name: "Design"}
    const child = {id: "b", name: "Design", parent}
    const folders = new Map([[child.id, child], [parent.id, parent]])
    assert.deepEqual(folderPath(folders, child.id), [parent, child])
    assert.deepEqual(folderPath(folders), [])
    assert.deepEqual(folderPath(folders, "missing"), [])
    parent.parent = child
    assert.deepEqual(folderPath(folders, child.id), [parent, child])
})

test("markup is inert text, unsupported binaries stay download-only", () => {
    assert.equal(previewType("text/html; charset=UTF-8"), "text")
    assert.equal(previewType("image/svg+xml"), "text")
    assert.equal(previewType("application/ld+json"), "text")
    assert.equal(previewType("APPLICATION/PDF"), "pdf")
    assert.equal(previewType("image/png"), "image")
    assert.equal(previewType("video/mp4"), "video")
    assert.equal(previewType("audio/mpeg"), "audio")
    assert.equal(previewType("application/octet-stream"), null)
    assert.equal(previewType("image/png+html"), null)
})

test("storage sizes work for zero bytes and string-valued GraphQL integers", () => {
    assert.equal(formatBytes(0), "0 B")
    assert.equal(formatBytes("1536"), "1.5 KB")
    assert.equal(formatBytes(2 ** 40), "1 TB")
})

test("multipart upload preserves the whole relative path, selected parent and expiry", async t => {
    const file = new File(["sample"], "a.txt", {type: "text/plain"})
    Object.defineProperty(file, "webkitRelativePath", {value: "Reports/2026/a.txt"})
    const requests = []
    const previous = globalThis.XMLHttpRequest
    t.after(() => {
        if (previous) globalThis.XMLHttpRequest = previous
        else delete globalThis.XMLHttpRequest
    })
    globalThis.XMLHttpRequest = class {
        upload = {}
        open(method, path) {
            assert.equal(method, "POST")
            assert.equal(path, "/storage_objects/upload")
        }
        setRequestHeader() {}
        send(body) {
            this.body = body
            requests.push(this)
        }
        abort() {
            this.onabort()
            this.onloadend()
        }
    }
    const projectId = "project"
    const options = {file, projectId, session: "test", folderId: "parent", expiresAt: "2031-07-14T12:15:00+02:00"}
    const progress = []
    const upload = uploadStorageObject({...options, onProgress: value => progress.push(value)})
    const [request] = requests
    assert.equal(request.body.get("project_id"), projectId)
    assert.equal(request.body.get("folder_id"), "parent")
    assert.equal(request.body.get("relative_path"), file.webkitRelativePath)
    assert.equal(request.body.get("expires_at"), "2031-07-14T10:15:00.000Z")
    assert.equal(await request.body.get("attachment").text(), "sample")
    request.upload.onprogress({lengthComputable: true, loaded: 3, total: 4})
    assert.deepEqual(progress, [75])
    request.status = 201
    request.response = {file_name: "a (1).txt"}
    request.onload()
    request.onloadend()
    assert.deepEqual(await upload, request.response)

    const failed = uploadStorageObject(options)
    requests[1].status = 413
    requests[1].onload()
    await assert.rejects(failed, /413/)
    const malformed = uploadStorageObject(options)
    requests[2].status = 200
    requests[2].onload()
    await assert.rejects(malformed, /Upload failed/)
    const controller = new AbortController()
    const cancelled = uploadStorageObject({...options, signal: controller.signal})
    controller.abort()
    await assert.rejects(cancelled, /cancelled/)
    await assert.rejects(uploadStorageObject({projectId, file}), /Sign in/)
    assert.equal(requests.length, 4)
})
