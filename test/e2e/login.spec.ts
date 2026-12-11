import {expect, test} from "@playwright/test";
import {applicationResponse, mockGraphql} from "./utils/graphql";

test.describe("login", () => {

    test("asks for a second factor when the account requires one", async ({page}) => {
        const operations = await mockGraphql(page, {
            Application: () => applicationResponse(),
            login: (variables) => ({
                data: {
                    usersLogin: {
                        __typename: "UsersLoginPayload",
                        errors: [{__typename: "ErrorCode", errorCode: variables.mfa ? "MFA_FAILED" : "MFA_REQUIRED", details: null}],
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
