import React from "react";
import {render, type RenderOptions, type RenderResult} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {MockedProvider, type MockedProviderProps} from "@apollo/client/testing/react";

export interface RenderWithProvidersOptions extends Omit<RenderOptions, "wrapper"> {
    /**
     * GraphQL responses the component may request, matched by query and
     * variables. See docs/testing.mdx for how to write them.
     */
    mocks?: MockedProviderProps["mocks"]
    /**
     * Extra providers placed inside the Apollo provider, e.g. a
     * ContextStoreProvider with prepared services.
     */
    wrapper?: React.ComponentType<{ children: React.ReactNode }>
}

export interface RenderWithProvidersResult extends RenderResult {
    user: ReturnType<typeof userEvent.setup>
}

/**
 * Renders a component the way the app does: inside an Apollo provider that
 * answers from the given mocks instead of Sagittarius. Returns a userEvent
 * instance alongside the usual Testing Library queries.
 */
export const renderWithProviders = (ui: React.ReactElement, options: RenderWithProvidersOptions = {}): RenderWithProvidersResult => {
    const {mocks = [], wrapper: Wrapper = React.Fragment, ...renderOptions} = options
    const user = userEvent.setup()
    const result = render(ui, {
        ...renderOptions,
        wrapper: ({children}) => <MockedProvider mocks={mocks}>
            <Wrapper>{children}</Wrapper>
        </MockedProvider>,
    })
    return {...result, user}
}
