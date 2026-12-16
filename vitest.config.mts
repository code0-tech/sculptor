import fs from "node:fs";
import path from "node:path";
import {parse} from "graphql";
import {defineConfig, type Plugin} from "vitest/config";

const root = import.meta.dirname
const edition = process.env.EDITION ?? "ce"

/**
 * Same lookup order as edition.mjs: a file in a higher edition overrides the
 * one in the edition it builds upon (ce -> ee -> cloud).
 */
const editionDirectories: Record<string, string[]> = {
    cloud: ["cloud", "ee", "ce"],
    ee: ["ee", "ce"],
    ce: ["ce"],
}

const sourceExtensions = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx"]

/**
 * Resolves "@edition/*" against the edition chosen with EDITION, falling back
 * to the edition it extends when a file is not overridden.
 */
const editionAlias = (): Plugin => ({
    name: "sculptor:edition-alias",
    enforce: "pre",
    resolveId(source) {
        if (!source.startsWith("@edition/")) return null
        const request = source.slice("@edition/".length)
        const candidates = (editionDirectories[edition] ?? editionDirectories.ce)
            .flatMap(directory => sourceExtensions.map(extension => path.join(root, "src/packages", directory, "src", request + extension)))
        return candidates.find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile()) ?? null
    },
})

/**
 * Mirrors the graphql-tag/loader rule from next.config.ts: a .graphql file
 * becomes a parsed DocumentNode, with "#import" fragments merged in.
 */
const graphqlLoader = (): Plugin => ({
    name: "sculptor:graphql-loader",
    transform(source, id) {
        if (!id.endsWith(".graphql")) return null
        const imports = source.split(/\r\n|\r|\n/)
            .filter(line => line.startsWith("#import "))
            .map(line => line.slice("#import ".length).trim())
        const document = parse(source)
        return {
            code: [
                ...imports.map((file, index) => `import fragment${index} from ${file};`),
                `const document = ${JSON.stringify(document)};`,
                `const names = new Set(document.definitions.filter(definition => definition.kind === "FragmentDefinition").map(definition => definition.name.value));`,
                `for (const fragment of [${imports.map((_, index) => `fragment${index}`).join(", ")}]) {`,
                `    for (const definition of fragment.definitions) {`,
                `        if (definition.kind === "FragmentDefinition" && names.has(definition.name.value)) continue;`,
                `        if (definition.kind === "FragmentDefinition") names.add(definition.name.value);`,
                `        document.definitions.push(definition);`,
                `    }`,
                `}`,
                `export default document;`,
            ].join("\n"),
            map: null,
        }
    },
})

export default defineConfig({
    plugins: [editionAlias(), graphqlLoader()],
    resolve: {
        alias: {
            "@core": path.join(root, "src/packages/core/src"),
            "@ce-internal": path.join(root, "src/packages/ce/src"),
            "@ee-internal": path.join(root, "src/packages/ee/src"),
            "@cloud-internal": path.join(root, "src/packages/cloud/src"),
            "@test": path.join(root, "test"),
            "@": path.join(root, "src"),
        },
    },
    test: {
        environment: "jsdom",
        setupFiles: ["./test/setup.ts"],
        include: ["src/**/*.test.{ts,tsx}", "test/unit/**/*.test.{ts,tsx}"],
        css: false,
        server: {
            deps: {
                // These packages import their own stylesheets, which Node cannot load.
                inline: ["@code0-tech/pictor", "@code0-tech/triangulum"],
            },
        },
    },
})
