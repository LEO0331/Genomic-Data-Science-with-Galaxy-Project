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

test("all installed Vitest family packages match the runner", () => {
  const runner = lock.packages["node_modules/vitest"].version;
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (/(?:^|\/)node_modules\/@vitest\//.test(path)) {
      assert.equal(entry.version, runner, path);
    }
  }
});
