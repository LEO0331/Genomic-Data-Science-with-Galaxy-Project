import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));

test("React and React DOM use the same exact runtime version", () => {
  const runtime = lock.packages["node_modules/react"].version;
  const renderer = lock.packages["node_modules/react-dom"].version;
  assert.equal(runtime, renderer);
  assert.equal(manifest.dependencies.react, runtime);
  assert.equal(manifest.dependencies["react-dom"], renderer);
});

test("Vitest and its coverage provider use the same exact version", () => {
  const runner = lock.packages["node_modules/vitest"].version;
  const coverage = lock.packages["node_modules/@vitest/coverage-v8"];
  assert.equal(coverage.version, runner);
  assert.equal(coverage.peerDependencies.vitest, runner);
  assert.equal(manifest.devDependencies.vitest, runner);
  assert.equal(manifest.devDependencies["@vitest/coverage-v8"], runner);
});

test("all release-coupled Vitest family packages match the runner", () => {
  const runner = lock.packages["node_modules/vitest"].version;
  const coverage = lock.packages["node_modules/@vitest/coverage-v8"];
  // These forked Istanbul libraries have their own release numbers.
  // They are not Vitest runner plugins; npm ci validates their declared ranges.
  const independent = new Set([
    "@vitest/istanbul-lib-coverage",
    "@vitest/istanbul-lib-report",
  ]);
  for (const [path, entry] of Object.entries(lock.packages)) {
    const match = path.match(/(?:^|\/)node_modules\/(@vitest\/[^/]+)$/);
    if (!match) continue;
    if (independent.has(match[1])) {
      assert.ok(coverage.dependencies?.[match[1]], path);
    } else {
      assert.equal(entry.version, runner, path);
    }
  }
});

test("TypeScript compiler is exactly locked and major upgrades require review", () => {
  const version = lock.packages["node_modules/typescript"].version;
  assert.equal(manifest.devDependencies.typescript, version);
  assert.equal(lock.packages[""].devDependencies.typescript, version);
  assert.match(version, /^5\./, "Review the Next.js and typescript-eslint peer ranges before upgrading the compiler major");
});
