import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseVcf } from "@/lib/vcf";

describe("pysam 0.23.3 differential parsing", () => {
  it("matches HTSlib-backed record identity, coordinates and original alleles", () => {
    const fixture = "tests/fixtures/vcf/synthetic.vcf";
    const reference = JSON.parse(execFileSync(process.env.PYTHON ?? "python3", [
      "tooling/reference/read_vcf.py", fixture
    ], { encoding: "utf8", timeout: 15_000 }));
    const result = parseVcf(readFileSync(fixture, "utf8"));
    if (!result.ok) throw new Error(result.error);
    expect(result.variants.map(({ chrom, pos, id, ref, alt }) => ({ chrom, pos, id, ref, alt }))).toEqual(reference);
  });
});
