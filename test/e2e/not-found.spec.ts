import {applicationResponse, expect, test} from "./utils/graphql";

test("shows the 404 page with the configured legal links", async ({page, mockGraphql}) => {
    await mockGraphql({
        Application: () => applicationResponse({privacyUrl: "https://code0.tech/privacy"}),
    })

    const response = await page.goto("/this-path-leads-nowhere")

    expect(response?.status()).toBe(404)
    await expect(page.getByTestId("not-found-page")).toContainText("This path leads nowhere.")
    await expect(page.getByRole("link", {name: "Privacy Policy"})).toHaveAttribute("href", "https://code0.tech/privacy")
})
