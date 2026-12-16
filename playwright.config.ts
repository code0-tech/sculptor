import {defineConfig, devices} from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3100)
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`

/**
 * End-to-end tests run against the production build (npm run build), so they
 * see the same output as a deployment. Sagittarius is not started: every
 * GraphQL request is answered in the browser by test/e2e/utils/graphql.ts.
 */
export default defineConfig({
    testDir: "./test/e2e",
    testMatch: "**/*.spec.ts",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 2 : undefined,
    reporter: process.env.CI ? [["list"], ["junit", {outputFile: "test-results/e2e-junit.xml"}]] : "list",
    use: {
        baseURL,
        testIdAttribute: "data-qa-selector",
        trace: "retain-on-failure",
    },
    projects: [
        {
            name: "chromium",
            use: {
                ...devices["Desktop Chrome"],
                // Lets a machine with a preinstalled Chromium skip "npx playwright install".
                launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
                    ? {executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}
                    : {},
            },
        },
        {name: "webkit", use: {...devices["Desktop Safari"]}},
    ],
    webServer: process.env.E2E_BASE_URL ? undefined : {
        command: "npm start",
        env: {PORT: String(port), HOSTNAME: "127.0.0.1"},
        url: `${baseURL}/login`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
    },
})
