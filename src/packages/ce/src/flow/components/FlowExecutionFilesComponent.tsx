import React from "react"
import {Button, Flex, Icon, Text} from "@code0-tech/pictor"
import type {ExecutionResult} from "@code0-tech/sagittarius-graphql-types"
import {useProjectStorage} from "@edition/storageobject/hooks/StorageObject.service.hook"
import {workflowFile} from "@edition/storageobject/utils/StorageObject.workflowFile.util"
import {formatBytes} from "@edition/storageobject/utils/StorageObject.formatBytes.util"
import type {WorkflowFile} from "@edition/storageobject/services/StorageObject.types"
import {StorageFilePreviewComponent} from "@edition/storageobject/components/StorageFilePreviewComponent"
import {executionFiles} from "../utils/Flow.executionFiles.util"
import styles from "./FlowExecutionFiles.module.scss"

interface Props {
    execution: ExecutionResult & {executionIdentifier?: string}
}

export const FlowExecutionFilesComponent: React.FC<Props> = ({execution}) => {
    const service = useProjectStorage()
    const [selected, setSelected] = React.useState<WorkflowFile>()
    const [saved, setSaved] = React.useState<WorkflowFile[]>([])
    const [error, setError] = React.useState(false)
    const [retry, refresh] = React.useReducer((version: number) => version + 1, 0)
    const {executionIdentifier, flow} = execution
    const flowId = flow?.id
    const files = React.useMemo(() => executionFiles(execution, saved), [execution, saved])
    const close = React.useCallback(() => setSelected(undefined), [])

    // Include files written as side effects even if the workflow returns a different value.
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
    return <Flex className={styles.files} role="region" aria-label="Execution files" align="center">
        <Flex align="center" className={styles.label} flex="none">
            <Icon icon="paperclip" size={15}/>
            <Text size="md">Files</Text>
        </Flex>
        {files.map(({file, input, output}) => {
            const role = input && output ? "Input & output" : output ? "Output" : "Input"
            return <Button key={file.id} variant="outlined" paddingSize="xs" flex="none"
                title={`Open ${file.fileName}`} aria-label={`${role} · ${file.fileName}`}
                onClick={() => setSelected(file)}>
                <Icon icon={output ? "arrow-up-right" : "arrow-down-right"} size={15}/>
                <Text hierarchy="tertiary" size="sm">{role}</Text>
                <Text size="md" className={styles.name}>{file.fileName}</Text>
                <Text size="sm" hierarchy="tertiary">{formatBytes(file.size)}</Text>
            </Button>
        })}
        {error && <Button onClick={refresh} flex="none" variant="none">
            <Icon icon="refresh" size={14}/> Retry loading output files
        </Button>}
        {selected && <StorageFilePreviewComponent key={selected.id} file={selected} onClose={close}/>}
    </Flex>
}
