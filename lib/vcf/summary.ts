import { VARIANT_TYPES, type VariantRecord, type VariantType } from "./types";

export function getVariantSummary(variants: readonly VariantRecord[]) {
  const typeCounts = Object.fromEntries(VARIANT_TYPES.map(type => [type, 0])) as Record<VariantType, number>;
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
