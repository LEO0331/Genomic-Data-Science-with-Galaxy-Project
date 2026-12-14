export const MAX_VCF_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_VCF_SIZE_ERROR = "VCF payload too large. Maximum supported size is 10 MB.";

type TextResult = { ok: true; text: string } | { ok: false; reason: "too-large" | "invalid" | "aborted" };

export async function readBoundedText(
  body: ReadableStream<Uint8Array> | null,
  signal?: AbortSignal,
  limit = MAX_VCF_SIZE_BYTES
): Promise<TextResult> {
  if (!body) return { ok: true, text: "" };
  if (body.locked) return { ok: false, reason: "invalid" };
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const parts: string[] = [];
  let bytes = 0;
  // Cancellation is best effort; do not await an uncooperative stream producer.
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    if (signal?.aborted) {
      cancel();
      return { ok: false, reason: "aborted" };
    }
    for (;;) {
      const { done, value } = await reader.read();
      if (signal?.aborted) return { ok: false, reason: "aborted" };
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        cancel();
        return { ok: false, reason: "too-large" };
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
    parts.push(decoder.decode());
    return { ok: true, text: parts.join("") };
  } catch {
    cancel();
    return { ok: false, reason: signal?.aborted ? "aborted" : "invalid" };
  } finally {
    signal?.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
