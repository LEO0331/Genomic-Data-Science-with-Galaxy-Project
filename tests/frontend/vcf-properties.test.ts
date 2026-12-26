// @vitest-environment node
import * as fc from "fast-check";
import { filterVariants, getVariantSummary, parseVcf, VARIANT_TYPES, variantsToCsv } from "@/lib/vcf";

const header = "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO";
const seed = 20261214;
const options = { seed, numRuns: 250 };
const sequence = fc.array(fc.constantFrom("A", "C", "G", "T"), { minLength: 1, maxLength: 8 }).map(bases => bases.join(""));
const alternate = fc.oneof(sequence, fc.constantFrom("*", "<DEL>", "."));
const row = fc.record({
  chrom: fc.constantFrom("chr1", "chr2", "chr3"),
  pos: fc.integer({ min: 1, max: 1_000_000 }),
  ref: sequence,
  alt: alternate
});
type Row = { chrom: string; pos: number; ref: string; alt: string };
const line = (record: Row) => [record.chrom, record.pos, ".", record.ref, record.alt, ".", "PASS", "."].join("\t");
const document = (records: Row[]) => [header, ...records.map(line)].join("\n");
function parseRecords(records: Row[]) {
  const result = parseVcf(document(records));
  if (!result.ok) throw new Error(result.error);
  return result.variants;
}

describe("seeded VCF properties", () => {
  it("reconciles accepted rows, counts, partitions, filtered subsequences and original alleles", async () => {
    await fc.assert(fc.property(fc.array(row, { maxLength: 40 }), records => {
      const variants = parseRecords(records);
      const summary = getVariantSummary(variants);
      expect(variants.map(({ chrom, pos, ref, alt }) => ({ chrom, pos, ref, alt }))).toEqual(records);
      expect(summary.totalVariants).toBe(records.length);
      expect(summary.uniqueChromosomes).toBe(new Set(records.map(record => record.chrom)).size);
      expect(Object.values(summary.typeCounts).reduce((sum, count) => sum + count, 0)).toBe(records.length);
      expect(summary.snpCount + summary.insertionCount + summary.deletionCount + summary.complexCount + summary.otherCount).toBe(records.length);
      expect(filterVariants(variants, "", "ALL", "ALL")).toEqual(variants);
      for (const type of VARIANT_TYPES) {
        const selected = filterVariants(variants, "", "ALL", type);
        expect(selected).toEqual(variants.filter(record => record.type === type));
        expect(selected.length).toBe(summary.typeCounts[type]);
      }
      expect(filterVariants(variants, "", "chr2", "ALL")).toEqual(variants.filter(record => record.chrom === "chr2"));
      expect(variantsToCsv(variants).split("\n")).toHaveLength(records.length + 1);
      expect(getVariantSummary([...variants].reverse())).toEqual(summary);
    }), options);
  });

  it("classification is invariant under ALT permutation and case", async () => {
    await fc.assert(fc.property(sequence, fc.array(sequence, { minLength: 2, maxLength: 5 }), (ref, alts) => {
      const base = { chrom: "chr1", pos: 1, ref, alt: alts.join(",") };
      const original = parseRecords([base])[0];
      const reversed = parseRecords([{ ...base, alt: [...alts].reverse().join(",") }])[0];
      const lowercase = parseRecords([{ ...base, ref: ref.toLowerCase(), alt: base.alt.toLowerCase() }])[0];
      expect(original).toBeDefined();
      expect(reversed?.type).toBe(original?.type);
      expect(lowercase?.type).toBe(original?.type);
    }), options);
  });

  it("strict rejects any malformed row and permissive accounts for every record", async () => {
    await fc.assert(fc.property(fc.array(row, { minLength: 1, maxLength: 30 }), fc.integer({ min: 1, max: 15 }), (records, invalidCount) => {
      const invalid = Array.from({ length: invalidCount }, () => "chr1\t-1\t.\tA\tG\t.\tPASS\t.");
      const content = [document(records), ...invalid].join("\n");
      const strict = parseVcf(content);
      const permissive = parseVcf(content, "permissive");
      expect(strict.ok).toBe(false);
      expect(permissive.ok).toBe(true);
      if (!permissive.ok) throw new Error(permissive.error);
      expect(permissive.variants).toEqual(parseRecords(records));
      expect(strict.diagnostics).toEqual(permissive.diagnostics);
      expect(permissive.diagnostics).toMatchObject({
        inputRecords: records.length + invalidCount, acceptedRecords: records.length, rejectedRecords: invalidCount
      });
    }), options);
  });

  it("arbitrary malformed text cannot produce unvalidated coordinates or inconsistent counts", async () => {
    await fc.assert(fc.property(fc.string({ maxLength: 200 }), input => {
      const result = parseVcf(header + "\n" + input, "permissive");
      const { inputRecords, acceptedRecords, rejectedRecords } = result.diagnostics;
      expect(inputRecords).toBe(acceptedRecords + rejectedRecords);
      if (result.ok) {
        expect(result.variants.length).toBe(acceptedRecords);
        for (const record of result.variants) expect(Number.isSafeInteger(record.pos) && record.pos > 0).toBe(true);
      }
    }), options);
  });
});
