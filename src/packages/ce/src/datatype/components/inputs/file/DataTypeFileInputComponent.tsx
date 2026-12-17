import React from "react"
import {Button, Icon, InputDescription, InputLabel, Text} from "@code0-tech/pictor"
import type {DataTypeInputComponentProps} from "../DataTypeInputComponent"
import {DataTypeInputValueComponent} from "../DataTypeInputValueComponent"
import {StorageWorkflowPickerComponent} from "@edition/storageobject/components/StorageWorkflowPickerComponent"
import type {WorkflowFile} from "@edition/storageobject/services/StorageObject.types"
import {fileReferences} from "@edition/storageobject/utils/StorageObject.references.util"

export type DataTypeFileInputComponentProps = DataTypeInputComponentProps

export const DataTypeFileInputComponent: React.FC<DataTypeFileInputComponentProps> = props => {
    const {schema, formValidation, title, initialValue, description, suggestions, onChange, nodeId, parameterIndex} = props
    const [open, setOpen] = React.useState(false)
    const dataSchema = "schema" in schema ? schema.schema : schema
    const multiple = dataSchema?.input === "list-file"
    const mime = dataSchema && "mimetype" in dataSchema ? dataSchema.mimetype : undefined
    const value = initialValue?.__typename === "LiteralValue" ? initialValue.value : undefined
    const files = React.useMemo(() => fileReferences(value), [value])
    const update = React.useCallback<NonNullable<DataTypeInputComponentProps["onChange"]>>(next => {
        formValidation?.setValue?.(next)
        onChange?.(next)
    }, [formValidation, onChange])
    const select = React.useCallback((chosen: WorkflowFile[]) => {
        update({__typename: "LiteralValue", value: multiple ? chosen : chosen[0]})
        setOpen(false)
    }, [multiple, update])
    const names = files.map(file => file.fileName).join(", ")
    const label = names || (multiple ? "Choose project files" : "Choose a project file")
    return <>
        {title && <InputLabel>{title}</InputLabel>}
        {description && <InputDescription>{description}</InputDescription>}
        <DataTypeInputValueComponent inside initialValue={initialValue} onChange={update} suggestions={suggestions}
            formValidation={formValidation} nodeId={nodeId} parameterIndex={parameterIndex}>
            <Button aria-label={label} title={label} variant="none" paddingSize="xxs" w="100%" miw="0"
                justify="flex-start" onClick={() => setOpen(true)}>
                <Icon icon="paperclip" size={15} flex="none"/>
                <Text style={{overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{label}</Text>
            </Button>
        </DataTypeInputValueComponent>
        {value && !files.length && !Array.isArray(value) && typeof value === "object" && "valueType" in value &&
            <InputDescription>Replace this embedded file with a project file before running.</InputDescription>}
        {open && <StorageWorkflowPickerComponent selected={files} multiple={multiple}
            mime={typeof mime === "string" ? mime : undefined} onSelect={select} onClose={() => setOpen(false)}/>}
    </>
}
