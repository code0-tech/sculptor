import React from "react"
import {Icon, MenuItem, Text} from "@code0-tech/pictor"
import {formatBytes} from "@edition/storageobject/utils/StorageObject.formatBytes.util"
import {fileReferences} from "@edition/storageobject/utils/StorageObject.references.util"
import type {WorkflowFile} from "@edition/storageobject/services/StorageObject.types"
import styles from "./FlowResultFiles.module.scss"

interface Props {
    value: unknown
    onOpen: (file: WorkflowFile) => void
}

/** Lists the files inside a recorded value. Menu items keep them reachable with the arrow keys. */
export const FlowResultFilesComponent: React.FC<Props> = ({value, onOpen}) => {
    const files = React.useMemo(
        () => Array.from(new Map(fileReferences(value).map(file => [file.id, file])).values()),
        [value]
    )

    return files.map(file => <MenuItem key={file.id} className={styles.file} title={`Open ${file.fileName}`}
                                       aria-label={`Open ${file.fileName}`} onSelect={() => onOpen(file)}>
        <Icon icon="paperclip" size={13}/>
        <Text size="sm" className={styles.name}>{file.fileName}</Text>
        <Text size="xs" hierarchy="tertiary">{formatBytes(file.size)}</Text>
    </MenuItem>)
}
