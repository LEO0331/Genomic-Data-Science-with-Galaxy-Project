import type { VariantRecord, VariantType } from "./types";

export function filterVariants(
  variants: VariantRecord[],
  search: string,
  chromosomeFilter: string,
  typeFilter: "ALL" | VariantType
): VariantRecord[] {
  const normalizedSearch = search.trim().toLowerCase();

  return variants.filter((variant) => {
    const matchesChromosome = chromosomeFilter === "ALL" || variant.chrom === chromosomeFilter;
    const matchesType = typeFilter === "ALL" || variant.type === typeFilter;

    const searchable = [
      variant.chrom,
      variant.pos.toString(),
      variant.id,
      variant.ref,
      variant.alt,
      variant.filter,
      variant.info
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = normalizedSearch.length === 0 || searchable.includes(normalizedSearch);

    return matchesChromosome && matchesType && matchesSearch;
  });
}

