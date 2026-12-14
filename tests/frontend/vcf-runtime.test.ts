import { parseVcf, variantsToCsv } from "@/lib/vcf";
import { parsedState } from "@/lib/runtime/vcf-loader";

const header = "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO";
function record(id: string, info: string) {
  return `chr1\t1\t${id}\tA\tG\t.\tPASS\t${info}`;
}

describe("runtime VCF safety", () => {
  it.each(["=1+1", "+1", "-1", "@SUM(1)", "＝1", "＋1", "－1", "＠SUM(1)"])("neutralizes spreadsheet cells beginning with %s", value => {
    const result = parseVcf(header + "\n" + record(value, value));
    if (!result.ok) throw new Error(result.error);
    expect(variantsToCsv(result.variants)).toContain(`"'${value}"`);
    expect(result.variants[0]?.id).toBe(value);
    expect(result.variants[0]?.info).toBe(value);
  });
  it("preserves ordinary fields and still escapes quotes", () => {
    const result = parseVcf(header + "\n" + record("normal", 'NOTE=a"b'));
    if (!result.ok) throw new Error(result.error);
    expect(variantsToCsv(result.variants)).toContain('"NOTE=a""b"');
  });
  it("presents generic line diagnostics and never echoes rejected raw rows", () => {
    const raw = "private-genomic-identifier";
    const result = parseVcf(header + "\n" + record("valid", ".") + "\n" + raw, "permissive");
    const state = parsedState(result, "sample");
    expect(state).toMatchObject({ phase: "ready", message: expect.stringContaining("Rejected 1 record(s).") });
    if (state.phase !== "ready") throw new Error("Expected ready");
    expect(state.message).not.toContain(raw);
    expect(parsedState(parseVcf(raw), "sample")).toMatchObject({ phase: "error" });
  });

  it("includes truncated diagnostic counts and preserves a clean success message", () => {
    const valid = record("valid", ".");
    const clean = parseVcf(header + "\n" + valid);
    expect(parsedState(clean, "sample")).toMatchObject({ phase: "ready", message: "Loaded sample with 1 variants." });
    const partial = parseVcf([header, valid, ...Array.from({ length: 102 }, () => "invalid")].join("\n"), "permissive");
    expect(parsedState(partial, "sample")).toMatchObject({ phase: "ready", message: expect.stringContaining("2 additional issue(s) omitted.") });
  });
});
