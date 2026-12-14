import type { ParseResult, VariantRecord } from "@/lib/vcf";
import type { WorkerReply } from "./vcf-worker-protocol";

export type LoadState =
  | { phase: "idle" }
  | { phase: "loading"; source: string }
  | { phase: "ready"; variants: VariantRecord[]; message: string }
  | { phase: "error"; message: string };

export function parsedState(result: ParseResult, source: string): LoadState {
  const { rejectedRecords, issues, omittedIssues } = result.diagnostics;
  const details = issues.map(issue => `Line ${issue.line}: ${issue.message}`).join(" ");
  const extra = omittedIssues ? ` ${omittedIssues} additional issue(s) omitted.` : "";
  if (!result.ok) return { phase: "error", message: `${result.error} ${details}${extra}`.trim() };
  const warning = rejectedRecords ? ` Rejected ${rejectedRecords} record(s).` : "";
  return {
    phase: "ready", variants: result.variants,
    message: `Loaded ${source} with ${result.variants.length} variants.${warning}${details ? " " + details : ""}${extra}`
  };
}

// One current operation, with cancellation and a lease check even if an I/O
// implementation ignores abort. A stale completion can never publish a state.
export class LatestLoad {
  private current: AbortController | undefined;

  begin(): AbortSignal {
    this.cancel();
    this.current = new AbortController();
    return this.current.signal;
  }

  isCurrent(signal: AbortSignal): boolean {
    return this.current?.signal === signal && !signal.aborted;
  }

  cancel(): void {
    this.current?.abort();
    this.current = undefined;
  }
}

export function parseInWorker(input: Blob | string, signal: AbortSignal): Promise<WorkerReply> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Load cancelled."));
      return;
    }
    const worker = new Worker("/generated/vcf-worker.js");
    let settled = false;
    const finish = () => {
      if (settled) return false;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      worker.terminate();
      return true;
    };
    const fail = (message: string) => {
      if (finish()) reject(new Error(message));
    };
    const abort = () => fail("Load cancelled.");
    const timer = setTimeout(() => fail("VCF parsing timed out."), 30_000);
    signal.addEventListener("abort", abort, { once: true });
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      if (finish()) resolve(event.data);
    };
    worker.onerror = () => fail("VCF worker failed.");
    worker.onmessageerror = () => fail("VCF worker response failed.");
    try {
      worker.postMessage(input);
    } catch {
      fail("Unable to start VCF parsing.");
    }
  });
}
