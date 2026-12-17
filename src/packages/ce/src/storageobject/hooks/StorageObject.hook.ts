import React from "react"
import {useApolloClient} from "@apollo/client/react"
import type {Namespace, NamespaceProject} from "@code0-tech/sagittarius-graphql-types"
import {GraphqlClient} from "@core/util/graphql-client"
import {StorageObjectService} from "../services/StorageObject.service"
import type {FolderFiles, StorageFolder, StorageFolderId} from "../services/StorageObject.types"
import {folderPath} from "../utils/StorageObject.folderPath.util"

interface Explorer {
    tree: Map<StorageFolderId, StorageFolder>
    files: FolderFiles
    canCreate: boolean
    errors: Map<StorageFolderId, string>
}

export const useStorageObjects = (namespaceId: Namespace['id'], projectId: NamespaceProject['id'],
    folderId?: StorageFolderId, previewParent?: StorageFolderId) => {
    const client = useApolloClient()
    const service = React.useMemo(() => new StorageObjectService(new GraphqlClient(client), namespaceId, projectId),
        [client, namespaceId, projectId])
    const [version, refresh] = React.useReducer((value: number) => value + 1, 0)
    const [data, setData] = React.useState<Explorer>()
    const [error, setError] = React.useState<string>()
    const [loading, setLoading] = React.useState(true)
    const [overrides, setOverrides] = React.useState(new Map<StorageFolderId, boolean>())
    const requested = React.useRef(new Set<StorageFolderId>())
    const generation = React.useRef(0)
    const tree = data?.tree
    const expanded = React.useMemo(() => {
        const ids = new Set(folderPath(tree ?? new Map(), folderId).map(folder => folder.id))
        for (const [id, open] of overrides) {
            if (open && tree?.has(id)) ids.add(id)
            else ids.delete(id)
        }
        return ids
    }, [tree, folderId, overrides])
    const visible = React.useMemo(() => {
        if (!tree) return new Set<StorageFolderId>()
        const ids = new Set([...expanded].filter(id => folderPath(tree, id).every(folder => expanded.has(folder.id))))
        if (previewParent && tree.has(previewParent)) ids.add(previewParent)
        return ids
    }, [expanded, tree, previewParent])
    const toggle = React.useCallback((id: StorageFolderId, open: boolean) => {
        setOverrides(previous => new Map(previous).set(id, open))
    }, [])
    const reveal = React.useCallback(() => setOverrides(new Map()), [])

    // Refresh open branches together so the active document stays mounted while its folder reloads.
    const reload = React.useEffectEvent(async () => {
        const files: FolderFiles = new Map()
        const errors = new Map<StorageFolderId, string>()
        const root = service.list()
        const branches = [...visible].map(async id => {
            try {
                files.set(id, (await service.files(id)).objects)
            } catch (reason) {
                errors.set(id, reason instanceof Error ? reason.message : "Couldn’t load this folder.")
            }
        })
        const [result] = await Promise.all([root, ...branches] as const)
        const tree = new Map(result.folders.map(folder => [folder.id, folder]))
        for (const id of visible) if (!tree.has(id)) files.delete(id)
        files.set(undefined, result.objects)
        return {tree, files, errors, canCreate: result.canCreate}
    })

    React.useEffect(() => {
        const revision = ++generation.current
        requested.current.clear()
        setLoading(true)
        setError(undefined)
        reload().then(result => {
            if (generation.current === revision) setData(result)
        }).catch(reason => {
            if (generation.current !== revision) return
            setData(undefined)
            setError(reason instanceof Error ? reason.message : "Couldn’t load files.")
        }).finally(() => {
            if (generation.current === revision) setLoading(false)
        })
        return () => {
            generation.current = revision + 1
        }
    }, [service, version])

    // Keep responses keyed by their parent. Expanding one branch never clears another branch.
    React.useEffect(() => {
        if (!data || loading) return
        const revision = generation.current
        for (const id of visible) {
            if (data.files.has(id) || data.errors.has(id) || requested.current.has(id)) continue
            requested.current.add(id)
            service.files(id).then(({objects}) => {
                if (revision !== generation.current) return
                setData(previous => previous && {...previous, files: new Map(previous.files).set(id, objects)})
            }).catch(reason => {
                if (revision !== generation.current) return
                const message = reason instanceof Error ? reason.message : "Couldn’t load this folder."
                setData(previous => previous && {...previous, errors: new Map(previous.errors).set(id, message)})
            })
        }
    }, [data, loading, visible, service])

    return {service, data, error, loading, refresh, expanded, toggle, reveal}
}
