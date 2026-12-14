import type { VariantRecord } from "./types";

export function variantsToCsv(variants: VariantRecord[]): string {
  const header = ["chrom", "pos", "id", "ref", "alt", "qual", "filter", "info", "type"];
  const rows = variants.map((variant) =>
    [
      variant.chrom,
      variant.pos.toString(),
      variant.id,
      variant.ref,
      variant.alt,
      variant.qual,
      variant.filter,
      variant.info,
      variant.type
    ]
      .map((value) => `"${value.replaceAll("\"", '""')}"`)
      .join(",")
  );

  return [header.join(","), ...rows].join("\n");
}

