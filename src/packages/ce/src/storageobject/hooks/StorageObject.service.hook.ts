import React from "react"
import {useParams} from "next/navigation"
import {useApolloClient} from "@apollo/client/react"
import {GraphqlClient} from "@core/util/graphql-client"
import {StorageObjectService} from "../services/StorageObject.service"

export const useProjectStorage = () => {
    const {namespaceId, projectId} = useParams<{namespaceId: string, projectId: string}>()
    const client = useApolloClient()
    return React.useMemo(() => new StorageObjectService(new GraphqlClient(client),
        `gid://sagittarius/Namespace/${Number(namespaceId)}`,
        `gid://sagittarius/NamespaceProject/${Number(projectId)}`), [client, namespaceId, projectId])
}
