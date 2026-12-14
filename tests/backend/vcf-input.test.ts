import { readBoundedText } from "@/lib/runtime/vcf-input";

function chunks(...values: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const value of values) controller.enqueue(value);
      controller.close();
    }
  });
}

describe("bounded UTF-8 decoding", () => {
  it("decodes a multibyte character split across chunks and accepts the exact byte limit", async () => {
    const bytes = new TextEncoder().encode("Aé");
    expect(await readBoundedText(chunks(bytes.slice(0, 2), bytes.slice(2)), undefined, 3)).toEqual({ ok: true, text: "Aé" });
  });
  it("rejects bytes exceeding the limit and cancels upstream", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(new Uint8Array(4)); },
      cancel
    });
    expect(await readBoundedText(body, undefined, 3)).toEqual({ ok: false, reason: "too-large" });
    expect(cancel).toHaveBeenCalledOnce();
    expect(body.locked).toBe(false);
  });
  it("rejects malformed UTF-8 and stream errors", async () => {
    expect(await readBoundedText(chunks(Uint8Array.of(0xff)))).toEqual({ ok: false, reason: "invalid" });
    expect(await readBoundedText(chunks(Uint8Array.of(0xc3)))).toEqual({ ok: false, reason: "invalid" });
    const broken = new ReadableStream<Uint8Array>({ start(controller) { controller.error(new Error("private")); } });
    expect(await readBoundedText(broken)).toEqual({ ok: false, reason: "invalid" });
  });
  it("handles absent and aborted bodies", async () => {
    expect(await readBoundedText(null)).toEqual({ ok: true, text: "" });
    const abort = new AbortController();
    const pending = new ReadableStream<Uint8Array>();
    const result = readBoundedText(pending, abort.signal);
    abort.abort();
    expect(await result).toEqual({ ok: false, reason: "aborted" });
    expect(await readBoundedText(new ReadableStream(), abort.signal)).toEqual({ ok: false, reason: "aborted" });
  });

  it("rejects a stream already locked by another reader", async () => {
    const stream = chunks(Uint8Array.of(65));
    const reader = stream.getReader();
    try {
      expect(await readBoundedText(stream)).toEqual({ ok: false, reason: "invalid" });
    } finally {
      reader.releaseLock();
    }
  });
});
