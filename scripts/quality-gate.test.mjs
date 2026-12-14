import assert from "node:assert/strict";
import test from "node:test";
import { evaluateQuality } from "./quality-gate.mjs";

const good = () => Object.fromEntries(["static", "coverage", "browser", "lighthouse", "science", "dependency-security"].map(name => [name, { result: "success" }]));
test("requires all six named lanes to succeed", () => {
  assert.equal(evaluateQuality(good()).passed, true);
  for (const result of ["failure", "cancelled", "skipped", "neutral"]) {
    assert.equal(evaluateQuality({ ...good(), science: { result } }).passed, false);
  }
  const missing = good();
  delete missing.browser;
  assert.equal(evaluateQuality(missing).passed, false);
  assert.equal(evaluateQuality({ ...missing, unknown: { result: "success" } }).passed, false);
  assert.throws(() => evaluateQuality(null), /Invalid quality/);
});
