import type {ExecutionResult} from "@code0-tech/sagittarius-graphql-types"
import type {WorkflowFile} from "@edition/storageobject/services/StorageObject.types"
import {fileReferences} from "@edition/storageobject/utils/StorageObject.references.util"

// Files a run stored although no input or result contains them, such as when a step returns only a path.
export const unreturnedFiles = (execution: ExecutionResult, saved: WorkflowFile[]) => {
    const returned = new Set(fileReferences(execution).map(file => file.id))
    return saved.filter(file => !returned.has(file.id))
}
