import assert from "node:assert/strict";
import test from "node:test";
import { deploymentOrigin, smokeDeployment } from "./smoke-deployment.mjs";

const origin = "https://example.vercel.app";
test("restricts smoke destinations and disallows redirects or credentials", () => {
  assert.equal(deploymentOrigin(origin), origin);
  for (const value of ["http://example.vercel.app", "https://example.vercel.app.evil.test", "https://evil.test", "https://user@example.vercel.app", origin + "/other", origin + "?token=x"]) {
    assert.throws(() => deploymentOrigin(value), /Expected/);
  }
});

function fakeRequest(failPath = "") {
  return async (url, options) => {
    assert.equal(new URL(url).origin, origin);
    assert.equal(options.redirect, "error");
    assert.equal(options.headers["x-vercel-protection-bypass"], "test-secret");
    const path = new URL(url).pathname;
    if (path === failPath) return new Response("", { status: 500 });
    if (path === "/api/health") return Response.json({ status: "ok" });
    if (path === "/api/variants/summary") {
      assert.equal(options.method, "POST");
      assert.match(options.body, /chrSynthetic/);
      return Response.json({ summary: { totalVariants: 1, snpCount: 1 } }, { headers: { "cache-control": "no-store" } });
    }
    return new Response("ok", { headers: { "content-type": path.endsWith(".js") ? "application/javascript" : "text/html" } });
  };
}
test("smoke exercises the deployed worker and synthetic API without private data", async () => {
  await smokeDeployment(origin, fakeRequest(), "test-secret");
  await assert.rejects(smokeDeployment(origin, fakeRequest("/generated/vcf-worker.js"), "test-secret"), /HTTP 500/);
});
