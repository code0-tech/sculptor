import {describe, expect, it} from "vitest";
import {screen} from "@testing-library/react";
import {useRouter} from "next/navigation";
import applicationQuery from "@edition/application/services/queries/Application.query.graphql";
import {NotFoundPage} from "@edition/error/pages/NotFoundPage";
import {renderWithProviders} from "@test/utils/renderWithProviders";

const applicationMock = {
    request: {query: applicationQuery},
    result: {
        data: {
            application: {
                __typename: "Application",
                metadata: {__typename: "ApplicationMetadata", extensions: [], version: "0.0.0"},
                legalNoticeUrl: null,
                privacyUrl: "https://code0.tech/privacy",
                termsAndConditionsUrl: null,
                identityProviders: null,
                settings: null,
                userAbilities: null,
            },
        },
    },
}

describe("NotFoundPage", () => {

    it("links the privacy policy configured in the application", async () => {
        renderWithProviders(<NotFoundPage/>, {mocks: [applicationMock]})

        expect(screen.getByText("404")).toBeInTheDocument()
        const privacyLink = await screen.findByRole("link", {name: "Privacy Policy"})
        expect(privacyLink).toHaveAttribute("href", "https://code0.tech/privacy")
        expect(screen.queryByRole("link", {name: "Legal Notice"})).not.toBeInTheDocument()
    })

    it("navigates back when going back", async () => {
        const {user} = renderWithProviders(<NotFoundPage/>, {mocks: [applicationMock]})

        await screen.findByRole("link", {name: "Privacy Policy"})
        await user.click(screen.getByRole("button", {name: "Go back"}))

        expect(useRouter().back).toHaveBeenCalled()
    })
})
