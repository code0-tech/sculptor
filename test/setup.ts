import "@testing-library/jest-dom/vitest";
import {cleanup} from "@testing-library/react";
import {afterEach, vi} from "vitest";

// Next's app router is not mounted in unit tests. Components that call
// useRouter/usePathname get a stub; override it per test with vi.mocked().
// The router is one shared object, so a test can assert on useRouter().push.
vi.mock("next/navigation", () => {
    const router = {
        back: vi.fn(),
        forward: vi.fn(),
        push: vi.fn(),
        replace: vi.fn(),
        refresh: vi.fn(),
        prefetch: vi.fn(),
    }
    return {
        useRouter: vi.fn(() => router),
        usePathname: vi.fn(() => "/"),
        useParams: vi.fn(() => ({})),
        useSearchParams: vi.fn(() => new URLSearchParams()),
        redirect: vi.fn(),
        notFound: vi.fn(),
    }
})

afterEach(() => {
    cleanup()
    // usePersistentReactiveArrayService keeps its stores on globalThis so they
    // survive navigation. Reset them so no test sees another test's data.
    globalThis.__sculptorPersistentReactiveServices = undefined
    // Reset (not just clear) so a mockReturnValue from one test does not leak
    // into the next; the vi.fn(impl) defaults from the mock above come back.
    vi.resetAllMocks()
})
