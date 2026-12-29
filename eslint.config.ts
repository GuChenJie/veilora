import { fileURLToPath } from "node:url";
import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/.next/",
    "**/dist/",
    "**/dist-test/",
    "**/coverage/",
    ".github/modernize/.runtime/",
    "apps/{web,admin}/next-env.d.ts",
  ]),
  {
    files: ["**/*.{js,mjs,cjs,jsx}"],
    extends: [js.configs.recommended],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  {
    files: ["eslint.config.ts", "apps/{api,web,admin}/**/*.{mjs,cjs}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
  },
  {
    files: ["apps/{web,admin,api}/**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-floating-promises": "error",
    },
  },
  {
    files: ["apps/{web,admin}/**/*.{js,jsx}"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["apps/{web,admin}/**/*.{js,jsx,ts,tsx}"],
    // Only register the rules in use, not the plugin's incompatible presets.
    plugins: {
      "react-hooks": { meta: reactHooks.meta, rules: reactHooks.rules },
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    files: ["apps/{web,admin}/**/*.{js,jsx,ts,tsx}"],
    extends: [next.configs["core-web-vitals"]],
    settings: {
      next: {
        rootDir: ["web", "admin"].map((app) =>
          fileURLToPath(new URL(`./apps/${app}/`, import.meta.url)),
        ),
      },
    },
    rules: { "@next/next/no-img-element": "error" },
  },
  prettier,
]);
