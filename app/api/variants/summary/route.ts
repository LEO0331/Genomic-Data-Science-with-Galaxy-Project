import { NextResponse } from "next/server";
import { parseVcf, getVariantSummary } from "@/lib/vcf";
import { MAX_VCF_SIZE_BYTES, MAX_VCF_SIZE_ERROR, readBoundedText } from "@/lib/runtime/vcf-input";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase();
  if (contentType !== "text/plain" && contentType !== "application/octet-stream") {
    return json({ error: "Expected plain text VCF payload." }, 415);
  }
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) return json({ error: "Invalid Content-Length." }, 400);
    if (Number(contentLength) > MAX_VCF_SIZE_BYTES) {
      return json({ error: MAX_VCF_SIZE_ERROR }, 413);
    }
  }

  const body = await readBoundedText(request.body, request.signal);
  if (!body.ok) {
    if (body.reason === "too-large") return json({ error: MAX_VCF_SIZE_ERROR }, 413);
    return json({ error: "Unable to read a valid UTF-8 VCF payload." }, 400);
  }
  const result = parseVcf(body.text);
  if (!result.ok) return json({ error: result.error, diagnostics: result.diagnostics }, 400);
  return json({ summary: getVariantSummary(result.variants) });
}
