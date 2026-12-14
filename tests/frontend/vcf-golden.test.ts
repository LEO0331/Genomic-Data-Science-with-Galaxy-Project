// @vitest-environment node
import { readFileSync } from "node:fs";
import { filterVariants, getVariantSummary, parseVcf, variantsToCsv } from "@/lib/vcf";
import expected from "../fixtures/vcf/synthetic.expected.json";

const fixture = (name: string) => readFileSync(`tests/fixtures/vcf/${name}`, "utf8");

describe("scientific golden fixtures", () => {
  it("matches manually reviewed record classes and summary", () => {
    const result = parseVcf(fixture("synthetic.vcf"));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.variants.map(record => record.type)).toEqual(expected.types);
    expect(getVariantSummary(result.variants)).toEqual(expected.summary);
    expect(result.diagnostics).toEqual({
      inputRecords: 10, acceptedRecords: 10, rejectedRecords: 0, issues: [], omittedIssues: 0
    });
    expect(variantsToCsv(filterVariants(result.variants, "", "ALL", "Mixed")) + "\n")
      .toBe(fixture("mixed.expected.csv"));
  });

  it("matches manually reviewed malformed-row diagnostics in both modes", () => {
    const content = fixture("malformed.vcf");
    const strict = parseVcf(content);
    const permissive = parseVcf(content, "permissive");
    expect(strict.ok).toBe(false);
    expect(permissive.ok).toBe(true);
    if (!permissive.ok) throw new Error(permissive.error);
    expect(permissive.variants.map(record => record.id)).toEqual(["valid"]);
    expect(permissive.diagnostics).toMatchObject({ inputRecords: 4, acceptedRecords: 1, rejectedRecords: 3, omittedIssues: 0 });
    expect(permissive.diagnostics.issues.map(({ line, code }) => ({ line, code }))).toEqual([
      { line: 3, code: "POSITION" }, { line: 4, code: "REF" }, { line: 5, code: "ALT" }
    ]);
    expect(strict.diagnostics).toEqual(permissive.diagnostics);
  });
});
