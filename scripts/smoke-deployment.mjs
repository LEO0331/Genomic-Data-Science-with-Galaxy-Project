import { fileURLToPath } from "node:url";

const fixture = "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\nchrSynthetic\t1\t.\tA\tG\t.\tPASS\t.";

export function deploymentOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !/^[a-z0-9-]+\.vercel\.app$/i.test(url.hostname) ||
    url.username || url.password || url.port || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Expected a Vercel HTTPS deployment origin");
  }
  return url.origin;
}

export async function smokeDeployment(value, request = fetch, bypass = "") {
  const origin = deploymentOrigin(value);
  const headers = bypass ? { "x-vercel-protection-bypass": bypass } : {};
  const get = async (path, options = {}) => {
    const response = await request(origin + path, {
      ...options, headers: { ...headers, ...options.headers },
      signal: AbortSignal.timeout(15_000), redirect: "error", cache: "no-store"
    });
    if (!response.ok) throw new Error(`Deployment smoke failed: ${path} HTTP ${response.status}`);
    return response;
  };
  const health = await (await get("/api/health")).json();
  if (health.status !== "ok") throw new Error("Unexpected health response");
  for (const path of ["/", "/workflow", "/variants", "/downloads"]) {
    const response = await get(path);
    if (!response.headers.get("content-type")?.includes("text/html")) throw new Error(`Expected HTML: ${path}`);
    await response.body?.cancel();
  }
  const worker = await get("/generated/vcf-worker.js");
  if (!/javascript|ecmascript/i.test(worker.headers.get("content-type") ?? "")) throw new Error("Worker asset is not JavaScript");
  await worker.body?.cancel();
  const response = await get("/api/variants/summary", {
    method: "POST", headers: { "content-type": "text/plain" }, body: fixture
  });
  if (!response.headers.get("cache-control")?.includes("no-store")) throw new Error("Summary response is cacheable");
  const body = await response.json();
  if (body.summary?.totalVariants !== 1 || body.summary?.snpCount !== 1) throw new Error("Unexpected synthetic summary");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await smokeDeployment(process.argv[2], fetch, process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "");
  console.log("Deployment smoke passed: health, four pages, worker asset, synthetic summary.");
}
