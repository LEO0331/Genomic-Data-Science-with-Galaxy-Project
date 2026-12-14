import type { AlleleType, AlternateAlleles, ReferenceAllele, VariantType } from "./types";

// Remove shared padding before classifying sequence changes. The SNP label is
// retained for compatibility; it denotes a single-base substitution here.
function classifyAllele(reference: ReferenceAllele, alternate: string): AlleleType {
  if (alternate === ".") return "Missing ALT";
  if (alternate === "*") return "Spanning deletion";
  if (alternate.startsWith("<")) return "Symbolic";

  let ref: string = reference.toUpperCase();
  let alt = alternate.toUpperCase();
  if (ref === alt) return "No change";
  if (ref.includes("N") || alt.includes("N")) return "Complex";

  while (ref.length && alt.length && ref[0] === alt[0]) {
    ref = ref.slice(1);
    alt = alt.slice(1);
  }
  while (ref.length && alt.length && ref[ref.length - 1] === alt[alt.length - 1]) {
    ref = ref.slice(0, -1);
    alt = alt.slice(0, -1);
  }
  if (!ref.length) return "Insertion";
  if (!alt.length) return "Deletion";
  if (ref.length === 1 && alt.length === 1) return "SNP";
  return "Complex";
}

export function classifyRecord(ref: ReferenceAllele, alt: AlternateAlleles): VariantType {
  const [firstAllele = alt, ...remaining] = alt.split(",");
  const first = classifyAllele(ref, firstAllele);
  return remaining.every(allele => classifyAllele(ref, allele) === first) ? first : "Mixed";
}
