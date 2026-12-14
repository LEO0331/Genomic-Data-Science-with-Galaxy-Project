import { LatestLoad, parseInWorker } from "@/lib/runtime/vcf-loader";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: { kind: "error"; message: string } }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();

  constructor() { FakeWorker.instances.push(this); }
}

describe("latest-load lease and worker lifecycle", () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("invalidates superseded loads and explicit cancellation", () => {
    const loads = new LatestLoad();
    const first = loads.begin();
    const second = loads.begin();
    expect(first.aborted).toBe(true);
    expect(loads.isCurrent(first)).toBe(false);
    expect(loads.isCurrent(second)).toBe(true);
    loads.cancel();
    expect(loads.isCurrent(second)).toBe(false);
  });
  it("terminates the worker after a reply", async () => {
    const loads = new LatestLoad();
    const pending = parseInWorker("synthetic", loads.begin());
    const worker = FakeWorker.instances[0];
    if (!worker) throw new Error("Missing worker");
    const reply = { kind: "error" as const, message: "example" };
    worker.onmessage?.({ data: reply });
    expect(await pending).toEqual(reply);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it("terminates superseded workers and rejects their promises", async () => {
    const loads = new LatestLoad();
    const pending = parseInWorker("first", loads.begin());
    const assertion = expect(pending).rejects.toThrow("Load cancelled.");
    loads.begin();
    await assertion;
    expect(FakeWorker.instances[0]?.terminate).toHaveBeenCalledOnce();
  });
  it("rejects already aborted signals without creating a worker", async () => {
    const loads = new LatestLoad();
    const signal = loads.begin();
    loads.cancel();
    await expect(parseInWorker("first", signal)).rejects.toThrow("Load cancelled.");
    expect(FakeWorker.instances).toHaveLength(0);
  });
  it("times out and terminates a nonresponsive worker", async () => {
    vi.useFakeTimers();
    const pending = parseInWorker("first", new AbortController().signal);
    const assertion = expect(pending).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(30_000);
    await assertion;
    expect(FakeWorker.instances[0]?.terminate).toHaveBeenCalledOnce();
  });
});
