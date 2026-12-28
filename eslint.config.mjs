import { readdirSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Marketplace features (one folder each) only talk to the rest of the app through the registry. */
const features = readdirSync(new URL("./src/marketplace", import.meta.url), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const noImport = (names, message) => {
  const folder = `(${names.join("|")})(/|$)`;
  return {
    "no-restricted-imports": [
      "error",
      { patterns: [{ regex: `(^|/)marketplace/${folder}|^(\\.\\./)+${folder}`, message }] },
    ],
  };
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**", "collab/**"],
    ignores: ["src/marketplace/**"],
    rules: noImport(features, "Go through src/marketplace/registry.server.ts instead of importing a feature."),
  },
  ...features
    .map((name) => ({ name, others: features.filter((f) => f !== name) }))
    .filter(({ others }) => others.length)
    .map(({ name, others }) => ({
      files: [`src/marketplace/${name}/**`],
      rules: noImport(others, "A feature cannot depend on another one."),
    })),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
