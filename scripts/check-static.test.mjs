import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { checkImports } from "./check-architecture.mjs";
import { normalizeFormat } from "./check-format.mjs";
import { findUnusedExports } from "./check-exports.mjs";

test("domain permits internal imports and consumers use the public entry", () => {
  assert.deepEqual(checkImports("lib/vcf/parser.ts", 'import type { T } from "./types";'), []);
  assert.deepEqual(checkImports("app/page.tsx", 'import { parseVcf } from "@/lib/vcf";'), []);
});

test("domain rejects external imports, deep consumer imports and computed imports", () => {
  for (const statement of [
    'import React from "react";', 'export { x } from "node:fs";',
    'import { x } from "../../app/page";', 'import { x } from "./index";',
    'const x = import(name);', 'const x = require("./types");'
  ]) assert.equal(checkImports("lib/vcf/parser.ts", statement).length, 1, statement);
  for (const statement of [
    'import { x } from "@/lib/vcf/parser";', 'export { x } from "../lib/vcf/types";',
    'type X = import("@/lib/vcf/types").X;', 'const x = import("@/lib/vcf/parser");'
  ]) assert.equal(checkImports("components/Explorer.tsx", statement).length, 1, statement);
});

test("whitespace normalization is deterministic and idempotent", () => {
  const result = normalizeFormat("const x = 1;  \r\n\r\n");
  assert.equal(result, "const x = 1;\n");
  assert.equal(normalizeFormat(result), result);
});

test("unused export checker distinguishes references from imports and barrel re-exports", () => {
  const root = mkdtempSync(join(tmpdir(), "vcf-static-"));
  try {
    mkdirSync(join(root, "lib", "vcf"), { recursive: true });
    mkdirSync(join(root, "app"));
    const files = {
      "lib/vcf/parser.ts": "export const used = 1; export const unused = 2; export type T = string;",
      "lib/vcf/index.ts": 'export { used, unused } from "./parser"; export type { T } from "./parser";',
      "app/page.ts": 'import { used, unused, type T } from "../lib/vcf"; export const value: T = String(used);'
    };
    for (const [file, content] of Object.entries(files)) writeFileSync(join(root, file), content);
    const program = ts.createProgram(Object.keys(files).map((file) => join(root, file)), { moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.ESNext, noLib: true });
    assert.deepEqual(findUnusedExports(program, root), [
      "lib/vcf/index.ts: unused export 'unused'",
      "lib/vcf/parser.ts: unused export 'unused'"
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
