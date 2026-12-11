import type {Page} from "@playwright/test";

export type GraphqlResponse = {
    data?: unknown
    errors?: Array<{ message: string }>
}

export type GraphqlHandler = (variables: Record<string, unknown>) => GraphqlResponse

/**
 * Answers the app's GraphQL requests in the browser, keyed by operation name
 * (the name after "query"/"mutation" in the .graphql file). An operation
 * without a handler gets a GraphQL error, so a missing mock shows up as a
 * failing assertion instead of a hanging request.
 *
 * Returns the operation names the app sent, in order.
 */
export const mockGraphql = async (page: Page, handlers: Record<string, GraphqlHandler>): Promise<string[]> => {
    const operations: string[] = []
    await page.route("**/graphql", async (route) => {
        const body = route.request().postDataJSON() as { operationName: string, variables?: Record<string, unknown> }
        operations.push(body.operationName)
        const handler = handlers[body.operationName]
        const response = handler
            ? handler(body.variables ?? {})
            : {errors: [{message: `No e2e mock for operation "${body.operationName}"`}]}
        await route.fulfill({json: response})
    })
    return operations
}

/**
 * The Application query is sent by every auth and error page.
 */
export const applicationResponse = (overrides: Record<string, unknown> = {}): GraphqlResponse => ({
    data: {
        application: {
            __typename: "Application",
            metadata: {__typename: "ApplicationMetadata", extensions: [], version: "0.0.0"},
            legalNoticeUrl: null,
            privacyUrl: null,
            termsAndConditionsUrl: null,
            identityProviders: null,
            settings: null,
            userAbilities: null,
            ...overrides,
        },
    },
})
