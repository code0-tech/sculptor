"use client"

import React, {startTransition} from "react";
import {Button, Spacing, TextInput, toast, useForm, useService, useStore} from "@code0-tech/pictor";
import {Namespace} from "@code0-tech/sagittarius-graphql-types";
import {ProjectService} from "@edition/project/services/Project.service";
import {InputDialog} from "@core/components/InputDialog";
import {UserService} from "@edition/user/services/User.service";
import {useUserSession} from "@edition/user/hooks/User.session.hook";
import {useOnboardingStore} from "@edition/onboarding/hooks/Onboarding.state.hook";

export interface ProjectCreateDialogComponentProps {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    namespaceId?: Namespace['id']
}

export const ProjectCreateDialogComponent: React.FC<ProjectCreateDialogComponentProps> = ({open, onOpenChange, namespaceId}) => {

    //TODO: user abilities for project creation within namespace

    const projectService = useService(ProjectService)
    const userService = useService(UserService)
    const userStore = useStore(UserService)
    const currentSession = useUserSession()
    const onboardingRunning = useOnboardingStore(state => state.running)
    const onboardingStep = useOnboardingStore(state => state.step)

    const currentUser = React.useMemo(
        () => userService.getById(currentSession?.user?.id),
        [userStore, currentSession]
    )

    const guided = React.useMemo(
        () => onboardingRunning && onboardingStep === "project" && !!currentUser?.username,
        [onboardingRunning, onboardingStep, currentUser]
    )

    const initialValues = React.useMemo(
        () => guided ? {
            name: `${currentUser?.username}'s first project`.slice(0, 50),
            description: "My first project to explore flows and modules."
        } : {name: null, description: null},
        [guided, currentUser]
    )

    const [inputs, validate] = useForm<{ name: string | null, description: string | null }>({
        useInitialValidation: false,
        initialValues: initialValues,
        validate: {
            name: (value) => {
                if (!value) return "Name is required"
                if (value.length < 3) return "Name needs to be at least 3 characters"
                if (value.length > 50) return "Name needs to be less than 50 characters"
                return null
            },
            description: (value) => {
                if (value && value.length > 50) return "Description needs to be less than 50 characters"
                return null
            },
        },
        onSubmit: (values) => {
            startTransition(() => {
                if (!namespaceId) {
                    toast({
                        title: "The current user does not have a personal workspace.",
                        color: "error",
                    })
                    return
                }
                projectService.projectCreate({
                    name: values.name!!,
                    description: values.description || undefined,
                    namespaceId: namespaceId
                }).then(payload => {
                    if ((payload?.errors?.length ?? 0) <= 0) {
                        onOpenChange?.(false)
                    }
                })
            })
        }
    })

    return <InputDialog
        title={"Create new project"}
        description={"Projects group the flows, modules and runtimes you build within this workspace."}
        open={open}
        onOpenChange={(open) => onOpenChange?.(open)}>
        <form noValidate onSubmit={(event) => {
            validate()
            event.preventDefault()
            event.stopPropagation()
            return false
        }}>
            <TextInput data-qa-selector={"dashboard-namespace-project-create-name"}
                       required
                       w={"100%"}
                       title={"Name"}
                       description={"Provide a simple project name"}
                       placeholder={"E.g. User management"}
                       {...inputs.getInputProps("name")}/>
            <Spacing spacing={"md"}/>
            <TextInput data-qa-selector={"dashboard-namespace-project-create-description"}
                       w={"100%"}
                       title={"Description"}
                       description={"Optionally provide a simple project description"}
                       placeholder={"E.g. Manage and authenticate users with rest routes"}
                       {...inputs.getInputProps("description")}/>
            <Spacing spacing={"xl"}/>
            <Button data-qa-selector={"dashboard-namespace-project-create-send"}
                    type={"submit"} color={"success"} w={"100%"}>Create project</Button>
        </form>
    </InputDialog>
}
