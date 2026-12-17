import assert from "node:assert/strict"
import test from "node:test"
import {explorerRows} from "../src/packages/ce/src/storageobject/utils/StorageObject.explorerRows.util.ts"

const earlier = "2026-03-01T10:00:00Z"
const later = "2026-03-01T13:00:00Z"

const fixture = () => ({
    tree: new Map([
        ["archive", {id: "archive", name: "Archive", updatedAt: later}],
        ["drafts", {id: "drafts", name: "Drafts", parent: {id: "art"}, updatedAt: earlier}],
        ["art", {id: "art", name: "Art", updatedAt: earlier}]
    ]),
    files: new Map([
        [undefined, [
            {id: "v10", fileName: "1-brief 10.pdf", byteSize: "11", updatedAt: earlier},
            {id: "v2", fileName: "1-brief 2.pdf", byteSize: "2", updatedAt: later}
        ]],
        ["art", [{id: "cover", fileName: "Cover.png"}]],
        ["drafts", [{id: "nested", fileName: "Cover.png"}]],
        ["archive", [{id: "copy", fileName: "Cover.png"}]]
    ]),
    expanded: new Set(["art", "drafts", "archive"]),
    errors: new Map(),
    search: "",
    sort: "Name",
    descending: false
})

const ids = options => explorerRows(options).map(row => row.entry.id)

test("expanded siblings keep their own files and indentation when a parent collapses", () => {
    const options = fixture()
    assert.deepEqual(explorerRows(options).map(({entry, parent, level}) => [entry.id, parent, level]), [
        ["archive", undefined, 0],
        ["copy", "archive", 1],
        ["art", undefined, 0],
        ["drafts", "art", 1],
        ["nested", "drafts", 2],
        ["cover", "art", 1],
        ["v2", undefined, 0],
        ["v10", undefined, 0]
    ])
    options.expanded.delete("art")
    assert.deepEqual(ids(options), ["archive", "copy", "art", "v2", "v10"])
    options.expanded.add("art")
    assert.deepEqual(ids(options), ["archive", "copy", "art", "drafts", "nested", "cover", "v2", "v10"])
})

test("folders precede files regardless of sort direction and names use natural order", () => {
    const options = {...fixture(), expanded: new Set()}
    assert.deepEqual(ids(options), ["archive", "art", "v2", "v10"])
    assert.deepEqual(ids({...options, descending: true}), ["art", "archive", "v10", "v2"])
    assert.deepEqual(ids({...options, sort: "Size"}), ["archive", "art", "v2", "v10"])
    assert.deepEqual(ids({...options, sort: "Modified"}), ["art", "archive", "v10", "v2"])
    assert.deepEqual(ids({...options, sort: "Modified", descending: true}), ["archive", "art", "v2", "v10"])
})

test("search stays within the current folder even with duplicate names in open branches", () => {
    const options = {...fixture(), folderId: "art", search: "  cOvEr  "}
    assert.deepEqual(ids(options), ["cover"])
    assert.deepEqual(ids({...options, search: "draft"}), ["drafts"])
    assert.deepEqual(ids({...options, folderId: undefined, search: "brief"}), ["v2", "v10"])
    assert.deepEqual(explorerRows({...options, search: "brief"}), [
        {level: 0, parent: "art", message: "No matches in this folder"}
    ])
    assert.deepEqual(explorerRows({...options, search: "  "}), explorerRows(fixture()))
})

test("loading, error and empty states stay local to the branch that owns them", () => {
    const options = fixture()
    options.files.delete("art")
    options.files.set("archive", [])
    options.files.delete("drafts")
    options.errors.set("drafts", "Couldn’t load files.")
    const rows = explorerRows(options)
    assert.deepEqual(rows.filter(row => "message" in row), [
        {parent: "archive", level: 1, message: "Empty folder"},
        {parent: "drafts", level: 2, message: "Couldn’t load files.", error: true},
        {parent: "art", level: 1, message: "Loading…"}
    ])
    assert.deepEqual(rows.filter(row => "entry" in row).map(row => row.entry.id),
        ["archive", "art", "drafts", "v2", "v10"])
    options.expanded.clear()
    assert.deepEqual(ids(options), ["archive", "art", "v2", "v10"])
})

test("sorting and filtering never mutate cached listings or expansion state", () => {
    const options = fixture()
    const before = structuredClone(options)
    explorerRows(options)
    explorerRows({...options, descending: true})
    explorerRows({...options, folderId: "art", search: "cover"})
    assert.deepEqual(options, before)
})
