import type { ParseResult } from "@/lib/vcf";

export type WorkerReply = { kind: "parsed"; result: ParseResult } | { kind: "error"; message: string };
