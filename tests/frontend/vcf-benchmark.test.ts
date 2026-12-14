// @vitest-environment node
import { filterVariants, getVariantSummary, parseVcf, variantsToCsv } from "@/lib/vcf";

it("measures synthetic 50,000-record parse/filter/export without genomic content in logs", () => {
  const input = ["#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO",
    ...Array.from({ length: 50_000 }, (_, i) => `chr${i % 2 + 1}\t${i + 1}\t.\tA\tG\t.\tPASS\t.`)
  ].join("\n");
  const start = performance.now();
  const result = parseVcf(input);
  if (!result.ok) throw new Error(result.error);
  const parsed = performance.now();
  const selected = filterVariants(result.variants, "", "chr1", "ALL");
  const summary = getVariantSummary(selected);
  const csv = variantsToCsv(selected);
  expect(summary.totalVariants).toBe(25_000);
  expect(csv.split("\n")).toHaveLength(25_001);
  console.info(JSON.stringify({ records: 50_000, parseMs: Math.round(parsed - start), filterSummaryExportMs: Math.round(performance.now() - parsed) }));
}, 20_000);
