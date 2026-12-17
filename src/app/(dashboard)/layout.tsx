"use client"

import React from "react";
import {useApolloClient} from "@apollo/client/react";
import {AuroraBackground, ContextStoreProvider} from "@code0-tech/pictor";
import {UserService} from "@edition/user/services/User.service";
import {GraphqlClient} from "@core/util/graphql-client";
import {useParams, usePathname} from "next/navigation";
import {OrganizationService} from "@edition/organization/services/Organization.service";
import {MemberService} from "@edition/member/services/Member.service";
import {NamespaceService} from "@edition/namespace/services/Namespace.service";
import {usePersistentReactiveArrayService} from "@/hooks/usePersistentReactiveArrayService";
import {RuntimeService} from "@edition/runtime/services/Runtime.service";
import {ProjectService} from "@edition/project/services/Project.service";
import {RoleService} from "@edition/role/services/Role.service";
import {Application, ApplicationService} from "@edition/application/services/Application.service";
import {useUserSession} from "@edition/user/hooks/User.session.hook";
import {OrganizationView} from "@edition/organization/services/Organization.view";
import {RoleView} from "@edition/role/services/Role.view";
import {Layout} from "@code0-tech/pictor/dist/components/layout/Layout";
import {
    DataType,
    Flow,
    FlowType,
    FunctionDefinition,
    Namespace,
    NamespaceMember,
    NamespaceProject,
    Runtime,
    RuntimeModule,
    User
} from "@code0-tech/sagittarius-graphql-types";
import {ApplicationMiddlewareComponent} from "@edition/application/components/ApplicationMiddlewareComponent";
import {MfaProviderComponent} from "@edition/user/components/MfaProviderComponent";
import {FullScreen} from "@code0-tech/pictor/dist/components/fullscreen/FullScreen";
import {ApplicationNavigationView} from "@edition/application/views/ApplicationNavigationView";
import {FlowService} from "@edition/flow/services/Flow.service";
import {FunctionService} from "@edition/function/services/Function.service";
import {DatatypeService} from "@edition/datatype/services/Datatype.service";
import {FlowTypeService} from "@edition/flowtype/services/FlowType.service";
import {ModuleService} from "@edition/module/services/Module.service";
import {AIService, Model} from "@edition/ai/services/AI.service";
import {UsageEntry, UsageService} from "@edition/usage/services/Usage.service";
import {TutorialButtonComponent} from "@edition/tutorial/components/TutorialButtonComponent";
import {OnboardingCardView} from "@edition/onboarding/views/OnboardingCardView";
import {recordNavigation} from "@core/util/Navigation.dialog.util";

interface ApplicationLayoutProps {
    children: React.ReactNode
    sidebar: React.ReactNode
    modal: React.ReactNode
}

const ApplicationLayout: React.FC<ApplicationLayoutProps> = ({children, sidebar, modal}) => {

    const client = useApolloClient()
    const pathname = usePathname()
    const params = useParams()
    const isFilesPage = !!params.projectId && pathname.endsWith("/files")
    const currentSession = useUserSession()

    const graphqlClient = React.useMemo(() => new GraphqlClient(client), [client])

    React.useEffect(() => {
        recordNavigation()
    }, [pathname])

    React.useEffect(() => {
        window.addEventListener("popstate", recordNavigation)
        return () => window.removeEventListener("popstate", recordNavigation)
    }, [])

    const namespaceIndex = Number(params.namespaceId)
    const projectIndex = Number(params.projectId)
    const namespaceId: Namespace['id'] = `gid://sagittarius/Namespace/${namespaceIndex}`
    const projectId: NamespaceProject['id'] = `gid://sagittarius/NamespaceProject/${projectIndex}`

    const application = usePersistentReactiveArrayService<Application, ApplicationService>(`dashboard::application::${currentSession?.id}`, (store) => new ApplicationService(graphqlClient, store))
    const user = usePersistentReactiveArrayService<User, UserService>(`dashboard::users::${currentSession?.id}`, (store) => new UserService(graphqlClient, store))
    const organization = usePersistentReactiveArrayService<OrganizationView, OrganizationService>(`dashboard::organizations::${currentSession?.id}`, (store) => new OrganizationService(graphqlClient, store))
    const member = usePersistentReactiveArrayService<NamespaceMember, MemberService>(`dashboard::members::${currentSession?.id}`, (store) => new MemberService(graphqlClient, store))
    const namespace = usePersistentReactiveArrayService<Namespace, NamespaceService>(`dashboard::namespaces::${currentSession?.id}`, (store) => new NamespaceService(graphqlClient, store))
    const runtime = usePersistentReactiveArrayService<Runtime, RuntimeService>(`dashboard::global_runtimes::${currentSession?.id}`, (store) => new RuntimeService(graphqlClient, store))
    const project = usePersistentReactiveArrayService<NamespaceProject, ProjectService>(`dashboard::projects::${currentSession?.id}`, (store) => new ProjectService(graphqlClient, store))
    const role = usePersistentReactiveArrayService<RoleView, RoleService>(`dashboard::roles::${currentSession?.id}`, (store) => new RoleService(graphqlClient, store))
    const flow = usePersistentReactiveArrayService<Flow, FlowService>(`dashboard::flows::${currentSession?.id}`, (store) => new FlowService(graphqlClient, store))
    const functions = usePersistentReactiveArrayService<FunctionDefinition, FunctionService>(`dashboard::functions::${currentSession?.id}`, (store) => new FunctionService(graphqlClient, store))
    const datatype = usePersistentReactiveArrayService<DataType, DatatypeService>(`dashboard::datatypes::${currentSession?.id}`, (store) => new DatatypeService(graphqlClient, store))
    const flowtype = usePersistentReactiveArrayService<FlowType, FlowTypeService>(`dashboard::flowtypes::${currentSession?.id}`, (store) => new FlowTypeService(graphqlClient, store))
    const modules = usePersistentReactiveArrayService<RuntimeModule, ModuleService>(`dashboard::modules::${currentSession?.id}`, (store) => new ModuleService(graphqlClient, store))
    const ai = usePersistentReactiveArrayService<Model, AIService>(`dashboard::ai::${currentSession?.id}`, (store) => new AIService(graphqlClient, store))
    const usage = usePersistentReactiveArrayService<UsageEntry, UsageService>(`dashboard::usage::${currentSession?.id}`, (store) => new UsageService(graphqlClient, store))

    const [projectStore, projectService] = project
    const [, flowService] = flow
    const [, functionService] = functions
    const [, datatypeService] = datatype
    const [, flowTypeService] = flowtype
    const [, moduleService] = modules
    const loadWorkflows = !!currentSession && !!params.namespaceId && !!params.projectId && !isFilesPage
    const runtimeId = React.useMemo(() => loadWorkflows
        ? projectStore.find(item => item.payload.id === projectId)?.payload.primaryRuntime?.id : undefined,
        [loadWorkflows, projectStore, projectId])

    React.useEffect(() => {
        if (loadWorkflows) projectService.values({namespaceId})
    }, [loadWorkflows, projectService, namespaceId])

    // Service instances are stable. Store tuples change whenever any dashboard data arrives.
    React.useEffect(() => {
        if (!loadWorkflows) return
        flowService.values({namespaceId, projectId})
        functionService.values({namespaceId, projectId, runtimeId})
        datatypeService.values({namespaceId, projectId, runtimeId})
        flowTypeService.values({namespaceId, projectId, runtimeId})
        moduleService.values({namespaceId, projectId, runtimeId})
    }, [loadWorkflows, runtimeId, namespaceId, projectId, flowService, functionService, datatypeService, flowTypeService, moduleService])

    const isAddLicensePage = pathname === '/licenses/add'
    // The session is browser-only. Wait for it before mounting services that query /graphql.
    if (currentSession === undefined) return null

    return <ContextStoreProvider
        services={[application, user, organization, member, namespace, runtime, project, role, flow, functions, datatype, flowtype, modules, ai, usage]}>
        <ApplicationMiddlewareComponent>
            <MfaProviderComponent>
                <FullScreen bg={"var(--primary)"}>
                    {!isFilesPage && <>
                        <div style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            transform: "scaleX(-1)",
                            height: "50%",
                            opacity: "0.25"
                        }}>
                            <div style={{
                                position: "absolute",
                                top: "0",
                                left: 0,
                                width: "100%",
                                height: "100%",
                                background: "radial-gradient(circle at top right,rgba(25, 24, 37, 0) 0%, var(--primary) 35%)",
                                zIndex: "1",
                                WebkitBackdropFilter: "blur(5rem)",
                            }}/>
                            <AuroraBackground/>

                        </div>

                        <div style={{
                            position: "absolute",
                            top: 0,
                            right: 0,
                            width: "100%",
                            transform: "",
                            height: "100%",
                            opacity: "0.25",
                            filter: "blur(5rem)",
                        }}>
                            <AuroraBackground/>

                        </div>
                    </>}
                    <Layout p={1} showLayoutSplitter={false} layoutGap={32}
                            leftContent={<ApplicationNavigationView/>}>
                        <Layout showLayoutSplitter={false} layoutGap={32}
                                leftContent={!isAddLicensePage && !isFilesPage ? <div style={{
                                    height: "100%",
                                    boxSizing: "border-box",
                                    maxWidth: "20vw"
                                }}>{sidebar}</div> : undefined}>
                            <>
                                {children}
                                {modal}
                                <TutorialButtonComponent/>
                                <OnboardingCardView/>
                            </>
                        </Layout>
                    </Layout>
                </FullScreen>
            </MfaProviderComponent>
        </ApplicationMiddlewareComponent>
    </ContextStoreProvider>
}

export default ApplicationLayout
