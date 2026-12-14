# Scientific invariants and review criteria

The application presents historical Galaxy outputs; it does not validate the original biological analysis. See [VCF supported format](vcf-supported-format.md) for the precise subset.

| Invariant | Enforcement |
| --- | --- |
| A successful parsed record has validated chromosome, position, REF and ALT | Runtime validators and branded TypeScript types |
| Input records = accepted records + rejected records | Parser diagnostics and regression tests |
| Strict parsing cannot return partial success | Discriminated result, parser and API tests |
| Permissive parsing reports rejected rows and bounded diagnostics | Parser and UI |
| Every ALT contributes to classification; each accepted row contributes once to summary | Classification and reconciliation tests |
| Sum of all record-type counts = total accepted records | Shared summary and regression tests |
| Filtering never creates records | Shared pure domain logic and seeded property checks |
| CSV represents the selected records and preserves original REF and ALT | Serialization regression tests and formula-cell neutralization; original parsed values remain unchanged |
| Local VCF upload remains in-browser | Dedicated same-origin worker and browser network regression test; human review still required |
| Published research files correspond to canonical source artifacts | Pinned artifact manifest, byte equality and workflow DAG checks; provenance still requires human review |

Do not interpret SNP as a population-frequency assertion, infer structural subtype from symbolic alleles, or count a missing ALT as a biological variant event. Unsupported syntax must be rejected explicitly.

Changes to scientific semantics require review of fixture expectations, the API contract, the browser display and documentation. No current test demonstrates full VCF specification or clinical correctness.
