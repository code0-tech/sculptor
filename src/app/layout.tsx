"use client";

import {
    ApolloClient,
    ApolloLink,
    CombinedGraphQLErrors,
    HttpLink,
    InMemoryCache,
    Observable,
    ServerError,
} from "@apollo/client";
import {ApolloProvider} from "@apollo/client/react";
import React, {Suspense} from "react";
import "./global.scss"
import {SetContextLink} from "@apollo/client/link/context";
import {ErrorLink} from "@apollo/client/link/error";
import {useRouter, useSelectedLayoutSegment} from "next/navigation";
import {Toaster} from "sonner";
import {Error} from "@code0-tech/sagittarius-graphql-types";
import {Inter} from 'next/font/google'
import {GraphQLFormattedError} from "graphql/error";
import {toast as pictorToast} from "@code0-tech/pictor/dist/components/toast/Toast";
import {createConsumer} from "@rails/actioncable";
import ActionCableLink from "graphql-ruby-client/subscriptions/ActionCableLink";
import {AIGenerationWatcherComponent} from "@edition/ai/components/AIGenerationWatcherComponent";

/**
 * Load the Inter font with Latin subset and swap display strategy
 */
const inter = Inter({
    subsets: ['latin'],
    display: "swap",
})


/**
 * Mapping of error codes to their descriptions
 */
const ErrorCodeDescription: Record<string, string> = {
    CANNOT_DELETE_LAST_ADMIN_ROLE: "Cannot delete role",
    CANNOT_MODERATE_USER: "Cannot moderate user",
    CANNOT_MODIFY_ADMIN: "Cannot modify admin",
    CANNOT_MODIFY_OWN_ADMIN: "Cannot modify self",
    CANNOT_MODIFY_OWN_BLOCKED_STATUS: "Cannot block self",
    CANNOT_REMOVE_LAST_ADMINISTRATOR: "Cannot remove admin",
    CANNOT_REMOVE_LAST_ADMIN_ABILITY: "Cannot remove ability",
    CYCLIC_DATA_TYPE_REFERENCE: "Dependency cycle detected",
    DATA_TYPE_NOT_FOUND: "Data type missing",
    EMAIL_VERIFICATION_SEND_FAILED: "Email send failed",
    EXECUTION_USAGE_RECORDING_FAILED: "Usage recording failed",
    EXTERNAL_IDENTITY_DOES_NOT_EXIST: "External identity missing",
    FAILED_TO_INVALIDATE_OLD_BACKUP_CODES: "Invalidation failed",
    FAILED_TO_RESET_PASSWORD: "Password reset failed",
    FAILED_TO_SAVE_VALID_BACKUP_CODE: "Save codes failed",
    FLOW_GENERATION_FAILED: "Flow generation failed",
    FLOW_NOT_FOUND: "Flow not found",
    FLOW_TYPE_NOT_FOUND: "Flow type missing",
    GENERATION_USAGE_RECORDING_FAILED: "AI usage recording failed",
    GENERIC_KEY_NOT_FOUND: "Key not found",
    IDENTITY_NOT_FOUND: "Identity not found",
    IDENTITY_VALIDATION_FAILED: "Identity validation failed",
    INCONSISTENT_NAMESPACE: "Inconsistent workspace",
    INVALID_ATTACHMENT: "Invalid attachment",
    INVALID_DATA_TYPE: "Invalid data type",
    INVALID_DATA_TYPE_LINK: "Invalid type link",
    INVALID_EXECUTION_RESULT: "Invalid execution result",
    INVALID_EXTERNAL_IDENTITY: "Invalid external identity",
    INVALID_FLOW: "Invalid flow",
    INVALID_FLOW_SETTING: "Invalid flow setting",
    INVALID_FLOW_TYPE: "Invalid flow type",
    INVALID_FLOW_TYPE_LINK: "Invalid flow type link",
    INVALID_FUNCTION_DEFINITION: "Invalid function definition",
    INVALID_FUNCTION_ID: "Invalid function ID",
    INVALID_LICENSE: "Invalid subscription",
    INVALID_LOGIN_DATA: "Invalid login data",
    INVALID_MODULE_CONFIGURATION: "Invalid module config",
    INVALID_MODULE_CONFIGURATION_DEFINITION: "Invalid config definition",
    INVALID_NAMESPACE_MEMBER: "Invalid workspace member",
    INVALID_NAMESPACE_PROJECT: "Invalid workspace project",
    INVALID_NAMESPACE_ROLE: "Invalid workspace role",
    INVALID_NODE_FUNCTION: "Invalid node function",
    INVALID_NODE_PARAMETER: "Invalid node parameter",
    INVALID_ORGANIZATION: "Invalid organization",
    INVALID_PARAMETER_DEFINITION: "Invalid parameter definition",
    INVALID_PARAMETER_INDEX: "Invalid parameter index",
    INVALID_PASSWORD_REPEAT: "Password mismatch",
    INVALID_REFERENCE_VALUE: "Invalid reference value",
    INVALID_RUNTIME: "Invalid runtime",
    INVALID_RUNTIME_FLOW_TYPE_SETTING: "Invalid flow type setting",
    INVALID_RUNTIME_FUNCTION_DEFINITION: "Invalid runtime function",
    INVALID_RUNTIME_MODULE: "Invalid runtime module",
    INVALID_RUNTIME_MODULE_DEFINITION: "Invalid module definition",
    INVALID_RUNTIME_MODULE_STATUS: "Invalid module status",
    INVALID_RUNTIME_PARAMETER_DEFINITION: "Invalid parameter definition",
    INVALID_RUNTIME_STATUS: "Invalid runtime status",
    INVALID_SETTING: "Invalid setting",
    INVALID_TOTP_SECRET: "Invalid TOTP secret",
    INVALID_USER: "Invalid user",
    INVALID_USER_IDENTITY: "Invalid user identity",
    INVALID_USER_NAMESPACE_PIN: "Invalid workspace pin",
    INVALID_USER_PROJECT_PIN: "Invalid project pin",
    INVALID_USER_SESSION: "Invalid user session",
    INVALID_VERIFICATION_CODE: "Invalid verification code",
    IS_PRIMARY_RUNTIME: "Is primary runtime",
    LICENSE_NOT_FOUND: "Subscription not found",
    LOADING_IDENTITY_FAILED: "Identity load failed",
    LOCK_TIMEOUT: "Lock timeout",
    MFA_FAILED: "MFA failed",
    MFA_REQUIRED: "MFA required",
    MISSING_DEFINITION: "Missing definition",
    MISSING_IDENTITY_DATA: "Missing identity data",
    MISSING_PARAMETER: "Missing parameter",
    MISSING_PERMISSION: "Missing permission",
    MISSING_PRIMARY_RUNTIME: "Missing primary runtime",
    NAMESPACE_MEMBER_NOT_FOUND: "Workspace member missing",
    NAMESPACE_NOT_FOUND: "Workspace not found",
    NAMESPACE_PROJECT_NOT_FOUND: "Workspace project missing",
    NAMESPACE_ROLE_NOT_FOUND: "Workspace role missing",
    NODE_NOT_FOUND: "Node not found",
    NO_DATA_TYPE_FOR_IDENTIFIER: "No data type",
    NO_DEFINITIONS: "No definitions available",
    NO_FLOW_TYPE_FOR_IDENTIFIER: "No flow type",
    NO_FREE_LICENSE_SEATS: "No subscription seats",
    NO_PRIMARY_RUNTIME: "No primary runtime",
    ORGANIZATION_NOT_FOUND: "Organization not found",
    OUTDATED_DEFINITION: "Outdated definition",
    PROJECT_NOT_FOUND: "Project not found",
    REFERENCED_VALUE_NOT_FOUND: "Referenced value missing",
    REGISTRATION_DISABLED: "Registration disabled",
    RUNTIME_MISMATCH: "Runtime mismatch",
    RUNTIME_MODULE_NOT_FOUND: "Runtime module missing",
    RUNTIME_NOT_ASSIGNED: "Runtime not assigned",
    RUNTIME_NOT_COMPATIBLE: "Runtime not compatible",
    RUNTIME_NOT_FOUND: "Runtime not found",
    TOTP_SECRET_ALREADY_SET: "TOTP already set",
    TOTP_SECRET_NOT_SET: "TOTP not set up",
    UNMODIFIABLE_FIELD: "Unmodifiable field",
    UNSUPPORTED_AUTHENTICATION: "Unsupported authentication",
    USER_BLOCKED: "User blocked",
    USER_NOT_FOUND: "User not found",
    USER_SESSION_NOT_FOUND: "Session not found",
    WRONG_TOTP: "Wrong TOTP code",
}

// A route-group transition (for example login → dashboard) starts a new cache.
// Updates within the group keep the client, subscriptions and in-flight requests.
const SessionProvider: React.FC<React.PropsWithChildren> = ({children}) => {
    const router = useRouter()
    const {client, cable} = React.useMemo(() => {
        const getToken = (): string | undefined => {
            try {
                const raw = localStorage.getItem("ide_code-zero_session")
                return raw ? JSON.parse(raw)?.token : undefined
            } catch {
                return undefined
            }
        }

        const toastHandler = (error: Error | GraphQLFormattedError) => {
            console.error("[ERROR]", error)
            const message = error && "errorCode" in error
                ? ErrorCodeDescription[error.errorCode as string] ?? "Internal error"
                : "Internal error"
            pictorToast({title: message, color: "error"})
        }

        const errorLink = new ErrorLink(({error}) => {
            if (error instanceof CombinedGraphQLErrors) {
                error.errors.forEach(toastHandler)
                return
            }
            if (error instanceof ServerError && error.statusCode === 401) {
                localStorage.removeItem("ide_code-zero_session")
                router.push("/login")
                return
            }
            toastHandler(error)
        })

        const authMiddleware = new SetContextLink(({headers}) => {
            const token = getToken()
            return {headers: {...headers, ...(token ? {authorization: `Session ${token}`} : {})}}
        })

        const responseHandlerLink = new ApolloLink((operation, forward) => new Observable(observer => {
            const sub = forward(operation).subscribe({
                next: result => {
                    // Mutation payloads carry application errors alongside their data.
                    for (const payload of Object.values(result.data ?? {})) {
                        if (payload && typeof payload === "object" && "errors" in payload && Array.isArray(payload.errors)) {
                            payload.errors.forEach(toastHandler)
                        }
                    }
                    observer.next(result)
                },
                error: error => observer.error(error),
                complete: () => observer.complete()
            })
            return () => sub.unsubscribe()
        }))

        const cable = createConsumer("/cable")
        const actionCableLink = new ActionCableLink({
            cable,
            connectionParams: () => {
                const token = getToken()
                return token ? {token: `Session ${token}`} : {}
            }
        })
        const link = ApolloLink.split(
            operation => operation.operationType === "subscription",
            actionCableLink,
            ApolloLink.from([errorLink, authMiddleware, responseHandlerLink, new HttpLink({uri: "/graphql"})])
        )
        const client = new ApolloClient({
            cache: new InMemoryCache(),
            link,
            defaultOptions: {
                watchQuery: {errorPolicy: "all"},
                query: {errorPolicy: "all"},
                mutate: {errorPolicy: "all"},
            },
        })
        return {client, cable}
    }, [router])

    React.useEffect(() => () => cable.disconnect(), [cable])

    return <ApolloProvider client={client}>
        <AIGenerationWatcherComponent/>
        {children}
    </ApolloProvider>
}

export default function RootLayout({children}: Readonly<{ children: React.ReactNode }>) {
    const segment = useSelectedLayoutSegment()
    return <html suppressHydrationWarning>
        <body className={inter.className}>
            <Suspense fallback={"loading..."}>
                <Toaster position={"top-center"}/>
                <SessionProvider key={segment}>{children}</SessionProvider>
            </Suspense>
        </body>
    </html>
}
