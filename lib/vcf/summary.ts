import type { VariantRecord, VariantType } from "./types";

export function getVariantSummary(variants: readonly VariantRecord[]) {
  const typeCounts = {
    SNP: 0, Insertion: 0, Deletion: 0, Complex: 0, Mixed: 0, Symbolic: 0,
    "Spanning deletion": 0, "Missing ALT": 0, "No change": 0
  } satisfies Record<VariantType, number>;
  const chromosomes = new Set<string>();
  for (const variant of variants) {
    typeCounts[variant.type]++;
    chromosomes.add(variant.chrom);
  }
  const snpCount = typeCounts.SNP;
  const insertionCount = typeCounts.Insertion;
  const deletionCount = typeCounts.Deletion;
  const complexCount = typeCounts.Complex;
  return {
    totalVariants: variants.length,
    snpCount, insertionCount, deletionCount, complexCount,
    uniqueChromosomes: chromosomes.size,
    otherCount: variants.length - snpCount - insertionCount - deletionCount - complexCount,
    typeCounts
  };
}
