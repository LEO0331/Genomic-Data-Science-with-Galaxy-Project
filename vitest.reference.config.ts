import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: { name: "reference", environment: "node", globals: true, include: ["tests/reference/**/*.test.ts"] },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } }
});
