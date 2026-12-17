import {expect, test as base} from "@playwright/test";

export type GraphqlResponse = {
    data?: unknown
    errors?: Array<{ message: string }>
}

export type GraphqlHandler = (variables: Record<string, unknown>) => GraphqlResponse

export type MockGraphql = (handlers: Record<string, GraphqlHandler>) => Promise<string[]>

/**
 * Playwright test with a mockGraphql fixture that answers the app's GraphQL
 * requests in the browser, keyed by operation name (the name after
 * "query"/"mutation" in the .graphql file). It returns the operation names the
 * app sent, in order.
 *
 * An operation without a handler gets a GraphQL error so the request does not
 * hang, and its name is recorded. When the test finishes, the fixture fails
 * the test if any operation was unhandled, even if the UI assertions passed
 * because the app handled the error.
 */
export const test = base.extend<{ mockGraphql: MockGraphql }>({
    mockGraphql: async ({page}, use) => {
        const unhandled: string[] = []
        await use(async (handlers) => {
            const operations: string[] = []
            await page.route("**/graphql", async (route) => {
                const body = route.request().postDataJSON() as { operationName: string, variables?: Record<string, unknown> }
                operations.push(body.operationName)
                const handler = handlers[body.operationName]
                if (!handler) unhandled.push(body.operationName)
                const response = handler
                    ? handler(body.variables ?? {})
                    : {errors: [{message: `No e2e mock for operation "${body.operationName}"`}]}
                await route.fulfill({json: response})
            })
            return operations
        })
        expect(unhandled, "GraphQL operations without an e2e mock").toEqual([])
    },
})

export {expect}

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
            captchaProvider: null,
            identityProviders: null,
            settings: null,
            userAbilities: null,
            ...overrides,
        },
    },
})
