import {afterEach, describe, expect, it, vi} from "vitest";
import {isRedirectTarget, isValidRedirect} from "@core/util/redirect";

describe("isValidRedirect", () => {

    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it("rejects an empty url", () => {
        expect(isValidRedirect(null)).toBe(false)
    })

    it("accepts a host from the allow list", () => {
        vi.stubEnv("NEXT_PUBLIC_ALLOWED_REDIRECT_DOMAINS", "code0.tech, example.com")
        expect(isValidRedirect("https://example.com/callback")).toBe(true)
    })

    it("accepts subdomains for a wildcard entry", () => {
        vi.stubEnv("NEXT_PUBLIC_ALLOWED_REDIRECT_DOMAINS", "*.code0.tech")
        expect(isValidRedirect("https://docs.code0.tech")).toBe(true)
        expect(isValidRedirect("https://code0.tech")).toBe(true)
    })

    it("rejects hosts that only end with an allowed name", () => {
        vi.stubEnv("NEXT_PUBLIC_ALLOWED_REDIRECT_DOMAINS", "*.code0.tech")
        expect(isValidRedirect("https://evilcode0.tech")).toBe(false)
    })
})

describe("isRedirectTarget", () => {

    it("only allows http and https", () => {
        expect(isRedirectTarget("https://code0.tech")).toBe(true)
        expect(isRedirectTarget("javascript:alert(1)")).toBe(false)
        expect(isRedirectTarget("not a url")).toBe(false)
    })
})
