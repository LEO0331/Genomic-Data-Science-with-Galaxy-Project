import type { VariantRecord } from "./types";

// Quote every cell and neutralize formula-leading values before CSV escaping.
// Spreadsheet behavior varies; this is a mitigation, not a guarantee.
function spreadsheetCell(value: string): string {
  const first = value.charCodeAt(0);
  const safe = /^[=+\-@＝＋－＠]/u.test(value.trimStart()) || first < 32 || first === 127
    ? "'" + value : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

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
      .map(spreadsheetCell)
      .join(",")
  );

  return [header.join(","), ...rows].join("\n");
}
