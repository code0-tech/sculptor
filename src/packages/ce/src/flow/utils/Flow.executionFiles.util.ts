import type {ExecutionResult} from "@code0-tech/sagittarius-graphql-types"
import type {WorkflowFile} from "@edition/storageobject/services/StorageObject.types"
import {fileReferences} from "@edition/storageobject/utils/StorageObject.references.util"

export interface ExecutionFile {
    file: WorkflowFile
    input: boolean
    output: boolean
}

export const executionFiles = (execution: ExecutionResult, saved: WorkflowFile[]) => {
    const files = new Map<number, ExecutionFile>()
    const add = (value: unknown, output: boolean) => {
        for (const file of fileReferences(value)) {
            const previous = files.get(file.id)
            // A later step reading an earlier output doesn't turn it into another input.
            if (previous && !output) continue
            files.set(file.id, {file, input: previous?.input ?? !output, output})
        }
    }
    add(execution.input, false)
    for (const node of execution.nodeResults?.nodes ?? []) {
        for (const parameter of node?.parameterResults ?? []) add(parameter?.value, false)
        if (node?.success?.__typename === "RawValue") add(node.success.value, true)
    }
    add(execution.success, true)
    add(saved, true)
    return Array.from(files.values())
}
