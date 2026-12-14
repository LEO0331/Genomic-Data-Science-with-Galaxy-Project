import nextVitals from "eslint-config-next/core-web-vitals";
import tseslint from "typescript-eslint";

const config = [
  ...nextVitals,
  {
    files: ["{app,components,data,lib,tests}/**/*.{ts,tsx}", "*.config.ts"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }
    },
    plugins: { "strict-ts": tseslint.plugin },
    rules: {
      "strict-ts/consistent-type-imports": ["error", { prefer: "type-imports", fixStyle: "inline-type-imports" }],
      "strict-ts/no-floating-promises": "error",
      "strict-ts/no-misused-promises": "error",
      "strict-ts/await-thenable": "error",
      "strict-ts/no-explicit-any": "error",
      "strict-ts/no-non-null-assertion": "error"
    }
  },
  {
    files: ["lib/vcf/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error", "window", "document", "navigator", "localStorage", "sessionStorage",
        "fetch", "XMLHttpRequest", "WebSocket", "process", "require", "globalThis"
      ]
    }
  }
];

export default config;
