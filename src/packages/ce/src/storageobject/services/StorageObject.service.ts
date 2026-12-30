import {GraphqlClient} from "@core/util/graphql-client"
import type {DocumentNode} from "graphql"
import {Namespace, NamespaceProject} from "@code0-tech/sagittarius-graphql-types"
import storageObjectQuery from "./queries/StorageObject.query.graphql"
import executionFilesQuery from "./queries/StorageExecutionFiles.query.graphql"
import storageObjectsQuery from "./queries/StorageObjects.query.graphql"
import downloadQuery from "./queries/StorageObjectDownload.query.graphql"
import foldersQuery from "./queries/StorageFolders.query.graphql"
import deleteObject from "./mutations/StorageObject.delete.mutation.graphql"
import renameObject from "./mutations/StorageObject.update.mutation.graphql"
import moveObject from "./mutations/StorageObject.move.mutation.graphql"
import changeExpiry from "./mutations/StorageObject.expiry.mutation.graphql"
import createFolder from "./mutations/StorageFolder.create.mutation.graphql"
import renameFolder from "./mutations/StorageFolder.rename.mutation.graphql"
import moveFolder from "./mutations/StorageFolder.move.mutation.graphql"
import deleteFolder from "./mutations/StorageFolder.delete.mutation.graphql"
import {Entry, StorageFolder, StorageFolderId, StorageObject, StorageObjectId, StorageObjectListResult} from "./StorageObject.types"

type ProjectQuery<T> = {namespace?: {project?: T | null} | null}
type Connection<T> = {nodes: (T | null)[]}
type Files = {storageObjects: Connection<StorageObject>, userAbilities: {createStorageObject: boolean}}
type Folders = {storageFolders: Connection<StorageFolder>}
type Download = {storageObject?: {downloadUrl?: string | null} | null}
type Payload = {errors?: {errorCode?: string}[], storageFolder?: {id: string}, storageObject?: {id: string}}

export class StorageObjectService {
    constructor(private readonly client: GraphqlClient, private readonly namespaceId: Namespace['id'],
                private readonly projectId: NamespaceProject['id']) {}

    private async project<T>(query: DocumentNode, variables: Record<string, unknown>): Promise<T> {
        const result = await this.client.query<ProjectQuery<T>>({
            query, fetchPolicy: "no-cache", errorPolicy: "none",
            // A reload after a change must not join a request that was sent before it.
            context: {queryDeduplication: false},
            variables: {namespaceId: this.namespaceId, projectId: this.projectId, ...variables}
        })
        const project = result.data?.namespace?.project
        if (!project) throw new Error("This project is unavailable or you no longer have access.")
        return project
    }

    async file(id: StorageObjectId) {
        const result = await this.project<{storageObject?: StorageObject | null}>(storageObjectQuery, {id})
        return result.storageObject
    }

    async executionFiles(flowId: string, executionIdentifier: string) {
        type Result = {flow?: {executionResult?: {outputFiles: Connection<StorageObject>} | null} | null}
        const result = await this.project<Result>(executionFilesQuery, {flowId, executionIdentifier, first: 50, after: null})
        return result.flow?.executionResult?.outputFiles.nodes.filter(file => file !== null) ?? []
    }

    async files(folderId?: StorageFolderId) {
        const result = await this.project<Files>(storageObjectsQuery, {first: 50, after: null, folderId: folderId ?? null})
        return {
            objects: result.storageObjects.nodes.filter(file => file !== null),
            canCreate: result.userAbilities.createStorageObject
        }
    }

    async list(): Promise<StorageObjectListResult> {
        // GraphqlClient follows each connection until all its pages have arrived.
        const [tree, root] = await Promise.all([
            this.project<Folders>(foldersQuery, {first: 50, after: null}),
            this.files()
        ])
        return {folders: tree.storageFolders.nodes.filter(folder => folder !== null), ...root}
    }

    // Request a fresh five-minute link per use. Send only its signature through the same-origin proxy.
    async downloadUrl(id: StorageObjectId): Promise<string> {
        const {storageObject} = await this.project<Download>(downloadQuery, {id})
        const signature = storageObject?.downloadUrl && new URL(storageObject.downloadUrl).searchParams.get("signature")
        if (!signature) throw new Error("This file is unavailable. It may have expired or been deleted.")
        return `/storage_objects/download?${new URLSearchParams({signature})}`
    }

    private async change(mutation: DocumentNode, variables: Record<string, unknown>) {
        const result = await this.client.mutate<Record<string, Payload>>({mutation, variables, errorPolicy: "none"})
        const payload = Object.values(result.data ?? {})[0]
        const error = payload?.errors?.[0]
        const messages: Record<string, string> = {
            STORAGE_NAME_TAKEN: "This name is already in use. Choose another name or folder.",
            STORAGE_FOLDER_CYCLE: "Choose a destination outside this folder.",
            STORAGE_FOLDER_NOT_FOUND: "This folder is no longer available.",
            STORAGE_OBJECT_NOT_FOUND: "This file is no longer available.",
            MISSING_PERMISSION: "You don’t have permission to make this change.",
            EXPIRES_AT_IN_PAST: "Choose a time in the future."
        }
        if (error || !(payload?.storageFolder || payload?.storageObject)) {
            throw new Error(messages[error?.errorCode ?? ""] ?? "Couldn’t save the change. Refresh and try again.")
        }
    }

    createFolder(name: string, parentId?: StorageFolderId) {
        return this.change(createFolder, {name, projectId: this.projectId, parentId: parentId ?? null})
    }

    rename(entry: Entry, name: string) {
        return "name" in entry ? this.change(renameFolder, {id: entry.id, name})
            : this.change(renameObject, {id: entry.id, fileName: name})
    }

    move(entry: Entry, target: StorageFolderId | null) {
        return "name" in entry ? this.change(moveFolder, {id: entry.id, parentId: target})
            : this.change(moveObject, {id: entry.id, folderId: target})
    }

    delete(entry: Entry) {
        return this.change("name" in entry ? deleteFolder : deleteObject, {id: entry.id})
    }

    setExpiry(id: StorageObjectId, expiresAt: string | null) {
        return this.change(changeExpiry, {id, expiresAt})
    }
}
