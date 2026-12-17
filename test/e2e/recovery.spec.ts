import {applicationResponse, expect, test} from "./utils/graphql";

test.describe("password recovery", () => {
    test("preserves the login query and validates the reset address", async ({page, mockGraphql}) => {
        await mockGraphql({Application: () => applicationResponse()})
        await page.goto("/login?redirect=projects")
        await expect(page.getByText("Your password was successfully reset.")).toHaveCount(0)
        await page.getByRole("link", {name: "Forgot password?"}).click()
        await expect(page).toHaveURL(/\/password\?redirect=projects$/)

        const submit = page.getByTestId("auth-password-send")
        await submit.click()
        await expect(page.getByText("Email is required")).toBeVisible()
        await page.getByPlaceholder("Email").fill("invalid")
        await submit.click()
        await expect(page.getByText("Please provide a valid email")).toBeVisible()
        await page.getByRole("link", {name: "Log in"}).click()
        await expect(page).toHaveURL(/\/login$/)
    })

    test("requests an emailed token and validates the code and matching passwords", async ({page, mockGraphql}) => {
        const requests: Record<string, unknown>[] = []
        await mockGraphql({
            Application: () => applicationResponse(),
            userPasswordResetRequest: variables => {
                requests.push(variables)
                return {data: {usersPasswordResetRequest: {
                    __typename: "UsersPasswordResetRequestPayload", errors: [], message: null,
                }}}
            },
        })
        await page.goto("/password")
        const sendToken = page.getByTestId("auth-password-send")
        await expect(sendToken).toBeEnabled()
        await page.getByPlaceholder("Email").fill("ada@code0.tech")
        await sendToken.click()
        await expect(page).toHaveURL(/\/password\/reset\?passwordReset=true$/)
        expect(requests).toEqual([{email: "ada@code0.tech"}])
        await expect(page.getByText(/If your email address exists/)).toBeVisible()

        const submit = page.getByTestId("auth-password-reset-send")
        const repeatPassword = page.getByPlaceholder("Repeat password")
        await page.getByPlaceholder("Password", {exact: true}).fill("Example!123")
        await repeatPassword.fill("Example!123")
        await submit.click()
        await expect(page.getByText("Code is required")).toBeVisible()
        await page.getByPlaceholder("Code").fill("email-token")
        await repeatPassword.fill("Different!123")
        await submit.click()
        await expect(page.getByText("Passwords do not match")).toBeVisible()
    })

    test("prefills the link token and confirms a successful reset on login", async ({page, mockGraphql}) => {
        const resets: Record<string, unknown>[] = []
        await mockGraphql({
            Application: () => applicationResponse(),
            userPasswordReset: variables => {
                resets.push(variables)
                return {data: {usersPasswordReset: {
                    __typename: "UsersPasswordResetPayload", errors: [], message: null,
                }}}
            },
        })
        await page.goto("/password/reset?code=link-token")
        await expect(page.getByPlaceholder("Code")).toHaveValue("link-token")
        const password = "Example!123"
        await page.getByPlaceholder("Password", {exact: true}).fill(password)
        await page.getByPlaceholder("Repeat password").fill(password)
        await page.getByTestId("auth-password-reset-send").click()
        await expect(page).toHaveURL(/\/login\?passwordReset=true$/)
        expect(resets).toEqual([{
            resetToken: "link-token", newPassword: password, newPasswordConfirmation: password,
        }])
        await expect(page.getByText("Your password was successfully reset.")).toBeVisible()
    })
})
