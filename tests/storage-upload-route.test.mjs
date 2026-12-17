import assert from "node:assert/strict"
import test from "node:test"
import {POST, PUT} from "../src/app/storage_objects/upload/route.ts"

test("multipart uploads pass through as a stream with their original boundary and status", async t => {
    const file = new File(["example"], "file.txt")
    const form = new FormData()
    form.set("attachment", file)
    form.set("relative_path", "Folder/file.txt")
    const request = new Request("http://localhost/storage_objects/upload", {method: "POST", body: form})
    const upstream = t.mock.method(globalThis, "fetch", async () =>
        Response.json({message: "Conflict"}, {status: 409}))
    const response = await POST(Object.assign(request, {nextUrl: new URL(request.url)}))
    const [target, options] = upstream.mock.calls[0].arguments
    assert.equal(target.pathname, "/storage_objects/upload")
    assert.equal(options.body, request.body)
    assert.equal(options.headers.get("content-type"), request.headers.get("content-type"))
    assert.equal(options.signal, request.signal)
    assert.equal(options.duplex, "half")
    assert.equal(options.redirect, "error")
    assert.equal(response.status, 409)
    assert.deepEqual(await response.json(), {message: "Conflict"})
})

test("signed uploads preserve only the signature and do not forward user credentials", async t => {
    const request = new Request("http://localhost/storage_objects/upload?signature=fixture&other=ignored", {
        method: "PUT", headers: {authorization: "test", cookie: "test"}, body: "abc"
    })
    const upstream = t.mock.method(globalThis, "fetch", async () => Response.json({}))
    await PUT(Object.assign(request, {nextUrl: new URL(request.url)}))
    const [target, options] = upstream.mock.calls[0].arguments
    assert.equal(target.search, "?signature=fixture")
    assert.equal(options.method, "PUT")
    assert.equal(options.headers.has("authorization"), false)
    assert.equal(options.headers.has("cookie"), false)
})

test("an unreachable upstream gives a safe, actionable error", async t => {
    t.mock.method(globalThis, "fetch", async () => { throw new Error("internal network details") })
    const request = new Request("http://localhost/storage_objects/upload", {method: "POST", body: "test"})
    const response = await POST(Object.assign(request, {nextUrl: new URL(request.url)}))
    assert.equal(response.status, 502)
    assert.deepEqual(await response.json(), {message: "Couldn’t reach the file storage service."})
})
