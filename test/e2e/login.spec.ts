import {applicationResponse, expect, test} from "./utils/graphql";

test.describe("login", () => {

    test("validates credentials before sending a login request", async ({page, mockGraphql}) => {
        await mockGraphql({Application: () => applicationResponse()})
        await page.goto("/login")
        const submit = page.getByTestId("auth-login-send")
        await submit.click()
        await expect(page.getByText("Email is required")).toBeVisible()
        await expect(page.getByText("Password is required")).toBeVisible()

        await page.getByPlaceholder("Email").fill("invalid")
        await page.getByPlaceholder("Password").fill("Example!123")
        await submit.click()
        await expect(page.getByText("Please provide a valid email")).toBeVisible()
    })

    test("shows invalid login data and opens the dashboard after a successful retry", async ({page, mockGraphql}) => {
        const email = "ada@code0.tech"
        const timestamp = "2026-01-01T00:00:00Z"
        const session = {
            __typename: "UserSession", id: "1", token: "test-session", active: true,
            createdAt: timestamp, updatedAt: timestamp,
            user: {
                __typename: "User", id: "1", email, username: "ada", firstname: "Ada", lastname: "Lovelace",
                admin: false, blocked: false, avatarPath: null, readme: null, namespace: null,
                createdAt: timestamp, updatedAt: timestamp, emailVerifiedAt: timestamp, userAbilities: null,
            },
        }
        const emptyConnection = {count: 0, nodes: [], pageInfo: {endCursor: null, hasNextPage: false}}
        const currentUser = {
            ...session.user,
            namespaceMemberships: emptyConnection,
            identities: emptyConnection,
            sessions: emptyConnection,
            mfaStatus: {enabled: false, totpEnabled: false, backupCodesCount: 0},
        }
        await mockGraphql({
            Application: () => applicationResponse(),
            Projects: () => ({data: {namespace: null}}),
            Flows: () => ({data: {namespace: null}}),
            Modules: () => ({data: {namespace: null}}),
            Users: () => ({data: {currentUser, users: emptyConnection}}),
            User: () => ({data: {user: session.user}}),
            login: (variables) => {
                const valid = variables.email === email && variables.password === "Example!123"
                return {data: {usersLogin: {
                    __typename: "UsersLoginPayload",
                    errors: valid ? [] : [{__typename: "Error", errorCode: "INVALID_LOGIN_DATA", details: null}],
                    userSession: valid ? session : null,
                }}}
            },
        })
        await page.goto("/login")
        await page.getByPlaceholder("Email").fill(email)
        const password = page.getByPlaceholder("Password")
        const submit = page.getByTestId("auth-login-send")
        await password.fill("wrong")
        await submit.click()
        await expect(page.getByText("Invalid login data", {exact: true})).toBeVisible()
        await expect(submit).toBeEnabled()
        await expect(page).toHaveURL(/\/login$/)
        expect(await page.evaluate(() => localStorage.getItem("ide_code-zero_session"))).toBeNull()

        await password.fill("Example!123")
        await submit.click()
        await expect(page).toHaveURL("/", {timeout: 15000})
        await expect.poll(async () => page.evaluate(() =>
            JSON.parse(localStorage.getItem("ide_code-zero_session") ?? "null")?.token
        )).toBe(session.token)
    })

    test("asks for a second factor when the account requires one", async ({page, mockGraphql}) => {
        const operations = await mockGraphql({
            Application: () => applicationResponse(),
            login: (variables) => ({
                data: {
                    usersLogin: {
                        __typename: "UsersLoginPayload",
                        errors: [{__typename: "Error", errorCode: variables.mfa ? "MFA_FAILED" : "MFA_REQUIRED", details: null}],
                        userSession: null,
                    },
                },
            }),
        })

        await page.goto("/login")
        await page.getByPlaceholder("Email").fill("ada@code0.tech")
        await page.getByPlaceholder("Password").fill("correct horse battery staple")
        await page.getByTestId("auth-login-send").click()

        await expect(page.getByText("Two-factor authentication")).toBeVisible()
        expect(operations).toContain("login")
    })
})
