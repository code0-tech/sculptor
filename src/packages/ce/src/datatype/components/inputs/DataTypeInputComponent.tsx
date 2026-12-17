import React from "react";
import {DataTypeTextInputComponent} from "./text/DataTypeTextInputComponent";
import {NodeSchema, Schema} from "@code0-tech/triangulum";
import {
    Flow,
    LiteralValue,
    NodeFunction,
    NodeParameterValue,
    ReferenceValue,
    SubFlowValue
} from "@code0-tech/sagittarius-graphql-types";
import {DataTypeBooleanInputComponent} from "@edition/datatype/components/inputs/boolean/DataTypeBooleanInputComponent";
import {DataTypeSelectInputComponent} from "@edition/datatype/components/inputs/select/DataTypeSelectInputComponent";
import {
    DataTypeListSelectInputComponent
} from "@edition/datatype/components/inputs/list-select/DataTypeListSelectInputComponent";
import {
    DataTypeListBooleanInputComponent
} from "@edition/datatype/components/inputs/list-boolean/DataTypeListBooleanInputComponent";
import {
    DataTypeListTextInputComponent
} from "@edition/datatype/components/inputs/list-text/DataTypeListTextInputComponent";
import {
    DataTypeListNumberInputComponent
} from "@edition/datatype/components/inputs/list-number/DataTypeListNumberInputComponent";
import {InputWrapperProps} from "@code0-tech/pictor/dist/components/form/InputWrapper";
import {DataTypeNumberInputComponent} from "@edition/datatype/components/inputs/number/DataTypeNumberInputComponent";
import {DataTypeDateInputComponent} from "@edition/datatype/components/inputs/date/DataTypeDateInputComponent";
import {DataTypeColorInputComponent} from "@edition/datatype/components/inputs/color/DataTypeColorInputComponent";
import {fileInput} from "@edition/datatype/utils/DataType.fileInput.util";
import {DataTypeFileInputComponent} from "@edition/datatype/components/inputs/file/DataTypeFileInputComponent";
import {DataTypeJSONInputComponent} from "@edition/datatype/components/inputs/json/DataTypeJSONInputComponent";
import {DataTypeGenericInputComponent} from "@edition/datatype/components/inputs/generic/DataTypeGenericInputComponent";
import {DataTypeTypeInputComponent} from "@edition/datatype/components/inputs/datatype/DataTypeTypeInputComponent";
import {
    DataTypeSubFlowInputComponent
} from "@edition/datatype/components/inputs/sub-flow/DataTypeSubFlowInputComponent";
import {
    DataTypeListSubFlowInputComponent
} from "@edition/datatype/components/inputs/list-sub-flow/DataTypeListSubFlowInputComponent";
import {DataTypeListInputComponent} from "@edition/datatype/components/inputs/list/DataTypeListInputComponent";
import {
    DataTypeUnionInputComponent
} from "@edition/datatype/components/inputs/union/DataTypeUnionInputComponent";
import {
    DataTypeProducerInputComponent
} from "@edition/datatype/components/inputs/producer/DataTypeProducerInputComponent";
import {exactProducers} from "@edition/datatype/utils/DataType.exactProducers.util";
import {sortSuggestions} from "@edition/datatype/utils/DataType.sortSuggestions.util";
import {suggestionCertainties} from "@edition/datatype/utils/DataType.suggestionCertainties.util";

export interface DataTypeInputComponentProps extends Omit<InputWrapperProps<NodeParameterValue | NodeFunction>, "onChange"> {
    schema: (NodeSchema | Schema)
    clearable?: boolean
    onChange?: (value: ReferenceValue | SubFlowValue | LiteralValue | NodeFunction | null) => void
    suggestions?: (NodeFunction | SubFlowValue | ReferenceValue | LiteralValue)[]
    onClear?: (event: React.MouseEvent<HTMLButtonElement>) => void
    flowId?: Flow['id']
    nodeId?: NodeFunction['id']
    parameterIndex?: number
    cast?: string | null
    onCastChange?: (cast: string | null) => void
}

export const DataTypeInputComponent: React.FC<DataTypeInputComponentProps> = (props) => {

    const {schema, ...rest} = props

    const certainties = React.useMemo(() => suggestionCertainties(schema), [schema])

    const suggestions = React.useMemo(
        () => sortSuggestions(
            (("schema" in (schema ?? {}) ? (schema as NodeSchema)?.schema?.suggestions : (schema as Schema)?.suggestions) ?? []) as (NodeFunction | ReferenceValue | LiteralValue)[],
            certainties
        ),
        [schema, certainties]
    )
    const inputName = "schema" in (schema ?? {}) ? (schema as NodeSchema)?.schema?.input : (schema as Schema)?.input

    return React.useMemo(
        () => {
            if ("schema" in (schema ?? {}) && (((schema as NodeSchema).blockedBy?.length ?? 0) > 0) && (rest.formValidation?.valid ?? false)) {
                return null
            }

            const isInlineReference = rest.initialValue?.__typename === "ReferenceValue"
                || (rest.initialValue?.__typename === "SubFlowValue" && inputName !== "sub-flow" && inputName !== "list-sub-flow")

            if (isInlineReference) {
                return <DataTypeTextInputComponent
                    suggestions={suggestions}
                    schema={schema}
                    {...rest}
                />
            }

            const fileSchema = fileInput(schema)
            if (fileSchema) {
                return <DataTypeFileInputComponent schema={fileSchema} suggestions={suggestions} {...rest}/>
            }

            switch (inputName) {
                case "boolean":
                    return <DataTypeBooleanInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}
                    />
                case "select":
                    return <DataTypeSelectInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "list-select":
                    return <DataTypeListSelectInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "list-boolean":
                    return <DataTypeListBooleanInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "list-text":
                    return <DataTypeListTextInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "list-number":
                    return <DataTypeListNumberInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "number":
                    return <DataTypeNumberInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "date":
                    return <DataTypeDateInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "color":
                    return <DataTypeColorInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "file":
                case "list-file":
                    return <DataTypeFileInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "list":
                    return <DataTypeListInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "data":
                    return exactProducers(schema).length > 0
                        ? <DataTypeProducerInputComponent
                            schema={schema}
                            suggestions={suggestions}
                            {...rest}/>
                        : <DataTypeJSONInputComponent
                            schema={schema}
                            suggestions={suggestions}
                            {...rest}/>
                case "type":
                    return <DataTypeTypeInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "union":
                    return <DataTypeUnionInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "generic":
                    return <DataTypeGenericInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "sub-flow":
                    return <DataTypeSubFlowInputComponent
                        schema={schema}
                        suggestions={suggestions}
                        {...rest}/>
                case "list-sub-flow":
                    return <DataTypeListSubFlowInputComponent
                        schema={schema}
                        {...rest}/>
                default:
                    return <DataTypeTextInputComponent
                        suggestions={suggestions}
                        schema={schema}
                        {...rest}
                    />
            }
        },
        [schema, rest.initialValue, inputName, suggestions?.length ?? 0, rest.formValidation?.valid ?? true, rest.formValidation?.notValidMessage ?? "", rest.flowId, rest.nodeId, rest.parameterIndex, rest.cast]
    )
}