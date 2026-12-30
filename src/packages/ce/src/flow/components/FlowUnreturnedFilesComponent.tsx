import React from "react"
import {Icon, MenuItem, Spacing, Text} from "@code0-tech/pictor"
import type {ExecutionResult} from "@code0-tech/sagittarius-graphql-types"
import {useProjectStorage} from "@edition/storageobject/hooks/StorageObject.service.hook"
import {workflowFile} from "@edition/storageobject/utils/StorageObject.workflowFile.util"
import type {WorkflowFile} from "@edition/storageobject/services/StorageObject.types"
import {FlowResultFilesComponent} from "./FlowResultFilesComponent"
import {unreturnedFiles} from "../utils/Flow.unreturnedFiles.util"

interface Props {
    execution: ExecutionResult & {executionIdentifier?: string}
    onOpen: (file: WorkflowFile) => void
}

export const FlowUnreturnedFilesComponent: React.FC<Props> = ({execution, onOpen}) => {
    const service = useProjectStorage()
    const [saved, setSaved] = React.useState<WorkflowFile[]>([])
    const [error, setError] = React.useState(false)
    const [retry, refresh] = React.useReducer((version: number) => version + 1, 0)
    const {executionIdentifier, flow} = execution
    const flowId = flow?.id
    const files = React.useMemo(() => unreturnedFiles(execution, saved), [execution, saved])

    React.useEffect(() => {
        if (!flowId || !executionIdentifier) return
        const controller = new AbortController()
        service.executionFiles(flowId, executionIdentifier).then(result => {
            if (controller.signal.aborted) return
            setSaved(result.map(workflowFile))
            setError(false)
        }).catch(() => {
            if (!controller.signal.aborted) setError(true)
        })
        return () => controller.abort()
    }, [service, flowId, executionIdentifier, retry])

    if (!files.length && !error) return null
    return <>
        <Spacing spacing="xs"/>
        <Text size="md">Other files from this run</Text>
        <FlowResultFilesComponent value={files} onOpen={onOpen}/>
        {error && <MenuItem onSelect={event => { event.preventDefault(); refresh() }}>
            <Icon icon="refresh" size={13}/> Retry loading files
        </MenuItem>}
    </>
}
