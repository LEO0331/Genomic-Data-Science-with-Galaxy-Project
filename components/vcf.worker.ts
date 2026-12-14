import { parseVcf } from "../lib/vcf";
import { MAX_VCF_SIZE_ERROR, readBoundedText } from "../lib/runtime/vcf-input";
import type { WorkerReply } from "../lib/runtime/vcf-worker-protocol";

async function parseInput(input: Blob | string): Promise<WorkerReply> {
  try {
    if (typeof input === "string") return { kind: "parsed", result: parseVcf(input, "permissive") };
    const body = await readBoundedText(input.stream());
    if (!body.ok) return { kind: "error", message: body.reason === "too-large" ? MAX_VCF_SIZE_ERROR : "Failed to read local VCF file as UTF-8." };
    return { kind: "parsed", result: parseVcf(body.text, "permissive") };
  } catch {
    return { kind: "error", message: "Failed to parse VCF." };
  }
}

self.addEventListener("message", (event: MessageEvent<Blob | string>) => {
  void parseInput(event.data).then(reply => self.postMessage(reply)).catch(() => {
    self.postMessage({ kind: "error", message: "Failed to parse VCF." });
  });
});
