import { mkdir } from "node:fs/promises";
import { rolldown } from "rolldown";

await mkdir("public/generated", { recursive: true });
const bundle = await rolldown({ input: "components/vcf.worker.ts", platform: "browser" });
try {
  await bundle.write({ file: "public/generated/vcf-worker.js", format: "iife", sourcemap: false });
} finally {
  await bundle.close();
}
