import {describe, expect, it, vi} from "vitest";
import {screen, within} from "@testing-library/react";
import {UserService} from "@edition/user/services/User.service";
import {NamespaceService} from "@edition/namespace/services/Namespace.service";
import {OrganizationService} from "@edition/organization/services/Organization.service";
import {ProjectService} from "@edition/project/services/Project.service";
import {FlowService} from "@edition/flow/services/Flow.service";
import {renderWithProviders} from "@test/utils/renderWithProviders";
import Home from "@/app/(dashboard)/page";
import Sidebar from "@/app/(dashboard)/@sidebar/page";

const services = vi.hoisted(() => new Map<unknown, unknown>())

vi.mock("@code0-tech/pictor", async importOriginal => ({
    ...await importOriginal<typeof import("@code0-tech/pictor")>(),
    useService: (service: unknown) => services.get(service),
    useStore: () => undefined,
}))

vi.mock("@edition/user/hooks/User.session.hook", () => ({
    useUserSession: () => ({user: {id: "gid://code0/User/1"}}),
}))

const personal = {
    id: "gid://code0/Namespace/12",
    parent: {__typename: "User", id: "gid://code0/User/1"},
    projects: {count: 1},
}
const team = {
    id: "gid://code0/Namespace/34",
    parent: {__typename: "Organization", id: "gid://code0/Organization/2"},
    projects: {count: 2},
}
const projects = [
    {id: "gid://code0/NamespaceProject/51", namespace: personal, name: "Notes", updatedAt: "2025-02-01"},
    {id: "gid://code0/NamespaceProject/62", namespace: team, name: "Archive", updatedAt: "2025-01-01"},
    {id: "gid://code0/NamespaceProject/73", namespace: team, name: "Billing", updatedAt: "2025-03-01"},
]

const renderHome = (namespaces: typeof personal[]) => {
    const user = {
        id: personal.parent.id,
        username: "alex",
        namespaceMemberships: {nodes: namespaces.map(namespace => ({namespace}))},
    }
    services.set(UserService, {getById: (id: string) => id === user.id ? user : undefined})
    services.set(OrganizationService, {getById: (id: string) => id === team.parent.id ? {name: "Acme"} : undefined})
    services.set(NamespaceService, {getById: (id: string) => namespaces.find(namespace => namespace.id === id)})
    services.set(ProjectService, {
        values: ({namespaceId}: {namespaceId: string}) => projects.filter(project => project.namespace.id === namespaceId),
    })
    services.set(FlowService, {
        values: ({namespaceId, projectId}: {namespaceId?: string, projectId: string}) =>
            namespaceId === projects[2].namespace.id && projectId === projects[2].id
                ? [{validationStatus: "INVALID", nodes: {count: 2}, executionResults: {count: 3}}]
                : [],
    })

    renderWithProviders(<>
        <main><Home/></main>
        <aside><Sidebar/></aside>
    </>)
    return {
        dashboard: within(screen.getByRole("main")),
        sidebar: within(screen.getByRole("complementary")),
    }
}

const expectStat = (label: string, value: number) => {
    const stats = within(document.querySelector<HTMLElement>('[data-qa-selector="dashboard-stats"]')!)
    expect(stats.getByText(label).parentElement?.nextElementSibling).toHaveTextContent(new RegExp(`^${value}$`))
}

describe("Home dashboard and sidebar", () => {
    it("shows zero totals and only workspace creation links without memberships", () => {
        const {dashboard, sidebar} = renderHome([])

        expectStat("Workspaces", 0)
        expectStat("Projects", 0)
        expectStat("Saved minutes", 0)
        expectStat("Invalid flows", 0)
        expect(dashboard.queryByText(/needs? attention/)).not.toBeInTheDocument()
        expect(sidebar.getByText("Workspaces")).toBeVisible()
        expect(sidebar.getByText("Recent projects")).toBeVisible()
        expect(sidebar.getAllByText("0")).toHaveLength(2)
        expect(dashboard.getByRole("link", {name: /create workspace/i})).toBeVisible()
        expect(sidebar.getByRole("link", {name: /create workspace/i})).toBeVisible()
        for (const link of screen.getAllByRole("link")) {
            expect(link).toHaveAttribute("href", "/workspaces/create")
        }
    })

    it("summarizes projects and flows across workspaces", () => {
        const {dashboard} = renderHome([personal, team])

        expectStat("Workspaces", 2)
        expectStat("Projects", 3)
        expectStat("Saved minutes", 6)
        expectStat("Invalid flows", 1)
        expect(dashboard.getByText("1 flow needs attention")).toBeVisible()
    })

    it("links each workspace from both the dashboard and sidebar", () => {
        const {dashboard, sidebar} = renderHome([personal, team])

        for (const region of [dashboard, sidebar]) {
            expect(region.getByRole("link", {name: /@alex's workspace/})).toHaveAttribute("href", "/namespace/12")
            expect(region.getByRole("link", {name: /Acme/})).toHaveAttribute("href", "/namespace/34")
        }
    })

    it("lists recent projects newest first with their owning workspace in the destination", () => {
        const {sidebar} = renderHome([personal, team])

        const links = sidebar.getAllByRole("link", {name: /Billing|Notes|Archive/})
        expect(links).toHaveLength(3)
        expect(links[0]).toHaveTextContent("Billing")
        expect(links[0]).toHaveAttribute("href", "/namespace/34/project/73")
        expect(links[1]).toHaveTextContent("Notes")
        expect(links[1]).toHaveAttribute("href", "/namespace/12/project/51")
        expect(links[2]).toHaveTextContent("Archive")
        expect(links[2]).toHaveAttribute("href", "/namespace/34/project/62")
    })
})
