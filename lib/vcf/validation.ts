import type { AlternateAlleles, Chromosome, GenomicPosition, ReferenceAllele } from "./types";

export function validateChromosome(value: string): Chromosome | undefined {
  return value !== "." && /^[^\s:]+$/.test(value) ? value as Chromosome : undefined;
}

export function validatePosition(value: string): GenomicPosition | undefined {
  if (!/^[1-9]\d*$/.test(value)) return undefined;
  const pos = Number(value);
  return Number.isSafeInteger(pos) ? pos as GenomicPosition : undefined;
}

export function validateReference(value: string): ReferenceAllele | undefined {
  return /^[ACGTN]+$/i.test(value) ? value as ReferenceAllele : undefined;
}

// Deliberately limited to sequence, symbolic, spanning-deletion and missing ALT.
// Breakends and other unsupported syntax are rejected with a diagnostic.
export function validateAlternates(value: string): AlternateAlleles | undefined {
  if (value === ".") return value as AlternateAlleles;
  const alleles = value.split(",");
  const valid = alleles.every(allele =>
    /^[ACGTN]+$/i.test(allele) || allele === "*" || /^<[A-Za-z0-9_:.\-]+>$/.test(allele)
  );
  return valid ? value as AlternateAlleles : undefined;
}
