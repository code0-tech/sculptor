import React from "react";
import {Button, Spacing, Text, useForm, useService, useStore} from "@code0-tech/pictor";
import {Flow, LiteralValue, Namespace, NamespaceProject} from "@code0-tech/sagittarius-graphql-types";
import {useParams} from "next/navigation";
import {FlowService} from "@edition/flow/services/Flow.service";
import {ProjectService} from "@edition/project/services/Project.service";
import {useSchemaAction} from "@edition/flow/components/FlowWorkerProvider";
import {DataTypeInputComponent} from "@edition/datatype/components/inputs/DataTypeInputComponent";
import {useFlowExecutionStore} from "@edition/flow/hooks/Flow.execution.hook";
import {useFlowViewStore} from "@edition/flow/hooks/Flow.view.hook";
import {Schema} from "@code0-tech/triangulum";
import {useDefaultValue} from "@edition/datatype/hooks/DataType.defaultValue.hook";
import {isVoidType} from "@edition/datatype/utils/DataType.isVoidType.util";

export const FlowExecuteDefaultView: React.FC<{onExecuted?: () => void}> = ({onExecuted}) => {
    const [running, setRunning] = React.useState(false)
    const [failure, setFailure] = React.useState<string>()
    const request = React.useRef<AbortController | null>(null)
    React.useEffect(() => () => request.current?.abort(), [])

    const params = useParams()

    const flowService = useService(FlowService)
    const flowStore = useStore(FlowService)
    const projectService = useService(ProjectService)
    const projectStore = useStore(ProjectService)
    const {execute, hydrated} = useSchemaAction()
    const addExecution = useFlowExecutionStore(s => s.addExecution)
    const openTab = useFlowViewStore(s => s.setTab)

    const [triggerSchema, setTriggerSchema] = React.useState<Schema | undefined>(undefined)

    const namespaceIndex = params.namespaceId as any as number
    const projectIndex = params.projectId as any as number
    const flowIndex = params.flowId as any as number
    const flowId: Flow['id'] = `gid://sagittarius/Flow/${flowIndex}`
    const namespaceId: Namespace['id'] = `gid://sagittarius/Namespace/${namespaceIndex}`
    const projectId: NamespaceProject['id'] = `gid://sagittarius/NamespaceProject/${projectIndex}`

    const defaultInput = useDefaultValue(triggerSchema?.type)

    const initialValues = React.useMemo(
        () => ({input: defaultInput ?? undefined}),
        [defaultInput]
    )

    const [inputs, validate, values] = useForm({
        initialValues,
    })

    const flow = React.useMemo(
        () => flowService.getById(flowId, {namespaceId, projectId}),
        [flowId, flowStore, namespaceId, projectId]
    )

    const project = React.useMemo(
        () => projectService.getById(projectId, {namespaceId}),
        [projectId, namespaceId, projectStore]
    )

    React.useEffect(() => {
        if (!flow) return
        if (!hydrated) return

        let cancelled = false
        execute({flow}).then(signatureSchema => {
            if (cancelled) return
            setTriggerSchema(signatureSchema?.return)
        })

        return () => {
            cancelled = true
        }
    }, [flow, flow?.editedAt, hydrated, execute])

    const onExecute = React.useCallback(async () => {
        const runtimeId = project?.primaryRuntime?.id
        if (!runtimeId || !flow || running) return
        const controller = new AbortController()
        request.current = controller
        setRunning(true)
        setFailure(undefined)
        try {
            if (flow.editedAt) {
                const flowInput = flowService.getPayloadById(flowId)
                const saved = flowInput && await flowService.flowUpdate({flowInput, flowId})
                if (!saved?.flow || saved.errors?.length) throw new Error("Couldn’t save the workflow. Check the edited step.")
            }
            await flowService.waitForValidation(flowId, controller.signal)
            const payload = await flowService.triggerExecution({
                flowId,
                runtimeId,
                input: values.input?.value ?? defaultInput?.value ?? null,
            })
            const executionIdentifier = payload?.executionIdentifier
            if (payload?.errors?.length || !executionIdentifier) throw new Error("Couldn’t start the workflow. Check the runtime connection.")
            addExecution({executionIdentifier, flowId, namespaceId, projectId})
            openTab("execution")
            onExecuted?.()
        } catch (error) {
            if (!controller.signal.aborted) setFailure(error instanceof Error ? error.message : "Couldn’t start the workflow.")
        } finally {
            setRunning(false)
        }
    }, [project?.primaryRuntime?.id, flow, running, flowService, flowId, values.input, defaultInput, addExecution, namespaceId, projectId, openTab, onExecuted])

    return <div data-qa-selector={"flow-builder-manual-execution-form"}>
        {triggerSchema && !isVoidType(triggerSchema.type) && (
            <>
                <DataTypeInputComponent
                    data-qa-selector={"flow-builder-manual-execution-input"}
                    title={"Input for manual execution"}
                    description={"The input passed to the trigger for this manual execution."}
                    schema={triggerSchema}
                    clearable
                    key={"flow-builder-manual-execution-input"}
                    {...inputs.getInputProps("input")}
                    onChange={() => validate("input")}
                />
                <Spacing spacing={"xl"}/>
            </>
        )}
        {failure && <Text role="alert">{failure}</Text>}
        <Button onClick={onExecute} w="100%" disabled={running || !project?.primaryRuntime?.id}
                color="tertiary" data-qa-selector="flow-builder-manual-execution-trigger">
            <Text>{running ? "Preparing execution…" : "Manually execute workflow"}</Text>
        </Button>
    </div>
}
