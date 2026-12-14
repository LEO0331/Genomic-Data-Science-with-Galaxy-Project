# VCF explorer supported format

The explorer is a **record-level presentation tool**, not a general VCF validator or clinical variant interpretation engine. It preserves the original REF and ALT text. It does not interpret genotypes, FORMAT, INFO annotations, reference genome identity, or biological significance.

- Tab-separated fixed columns (#CHROM, POS, ID, REF, ALT, QUAL, FILTER, INFO), optionally followed by FORMAT and unique sample names. Rows must match header column count. Metadata lines precede the header.
- CHROM must be nonempty, not a dot, and contain no whitespace or colon. POS must be a positive safe integer (special telomeric coordinates are outside this subset).
- REF accepts A/C/G/T/N sequence; ALT accepts comma-separated sequence alleles, symbolic identifiers such as `<DEL>`, spanning-deletion `*`, or a sole missing value `.`. Breakends and other syntax outside this subset are explicitly rejected.
- ID, QUAL, FILTER and INFO must be nonempty, with a dot for missing values; QUAL must be finite and nonnegative or a dot. Full VCF metadata, FILTER, INFO and genotype semantic validation is out of scope.
- For sequence alleles, remove common prefix and suffix to distinguish substitutions, pure insertions/deletions and complex changes. Ambiguous N-containing changes are Complex. SNP is a compatibility label for a single-base substitution, not a population-frequency assertion. Symbolic alleles remain Symbolic without structural subtype inference.
- Classify every ALT allele. If classifications agree, the record uses that class; otherwise it is Mixed. Special categories are counted explicitly. One accepted row contributes exactly one record to the summary; not one per ALT allele. Missing ALT and No change count as accepted records, not biological variant events.
- The default parser and summary API are strict: any rejected row causes failure. The browser uses permissive mode: accepted rows may be explored, but rejected counts and line diagnostics are shown. Invalid document headers and wholly rejected datasets fail in both modes. At most 100 issue details are retained, with omitted counts reported. Blank lines are ignored.
- Existing summary fields remain, with additive otherCount and typeCounts. Total variants means accepted VCF records (including special categories); typeCounts reconcile to that total. CSV exports retain the original REF/ALT and record-level class, with a protective apostrophe on formula-like cells as described in [runtime reliability](runtime-reliability.md).
- The parser does not normalize genomic coordinates, left-align alleles against a reference, validate annotations, or claim complete specification compliance.

Original research artifacts are intentionally unchanged.
