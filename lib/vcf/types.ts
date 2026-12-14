export const VARIANT_TYPES = [
  "SNP", "Insertion", "Deletion", "Complex", "Mixed", "Symbolic",
  "Spanning deletion", "Missing ALT", "No change"
] as const;

export type VariantType = (typeof VARIANT_TYPES)[number];
export type AlleleType = Exclude<VariantType, "Mixed">;

declare const positionBrand: unique symbol;
declare const chromosomeBrand: unique symbol;
declare const referenceBrand: unique symbol;
declare const alternateBrand: unique symbol;
export type GenomicPosition = number & { readonly [positionBrand]: true };
export type Chromosome = string & { readonly [chromosomeBrand]: true };
export type ReferenceAllele = string & { readonly [referenceBrand]: true };
export type AlternateAlleles = string & { readonly [alternateBrand]: true };

export type VariantRecord = Readonly<{
  chrom: Chromosome;
  pos: GenomicPosition;
  id: string;
  ref: ReferenceAllele;
  alt: AlternateAlleles;
  qual: string;
  filter: string;
  info: string;
  type: VariantType;
}>;

export type ParseIssue = Readonly<{
  line: number;
  code: "EMPTY" | "HEADER" | "COLUMNS" | "CHROM" | "POSITION" | "REF" | "ALT" | "FIELD";
  message: string;
}>;

export type ParseDiagnostics = Readonly<{
  inputRecords: number;
  acceptedRecords: number;
  rejectedRecords: number;
  issues: readonly ParseIssue[];
  omittedIssues: number;
}>;

export type ParseResult =
  | { ok: true; variants: VariantRecord[]; diagnostics: ParseDiagnostics }
  | { ok: false; error: string; diagnostics: ParseDiagnostics };

export type ParseMode = "strict" | "permissive";
