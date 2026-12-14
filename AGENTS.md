# Repository engineering rules

This is a Next.js portfolio and VCF exploration app, not a clinical interpretation engine or online Galaxy compute service.

## Automated checks

Run `npm ci` and `npm run check:static` before proposing a PR. Also run `npm run coverage`, `npm run build`, and `npm run test:e2e` for changes to application behavior. Do not bypass failures or weaken coverage thresholds merely to make CI green.

The stable pre-merge check is `required-quality` in Quality Gate. See [CI governance](docs/ci-governance.md). Use the PR checklist, report unexecuted checks and outstanding debt, inspect failing logs, and add regression tests instead of bypassing gates. Never grant deployment credentials to PR jobs or change branch protection without owner review.

## Architecture

- Application and test consumers import the VCF domain through `@/lib/vcf`. Internal modules use relative imports, never the public barrel.
- Keep `lib/vcf` independent of React, Next.js, Node I/O and browser/network APIs.
- Use strict TypeScript, type-only imports, checked array access and explicit async error handling. Do not use non-null assertions or casts to suppress a failing invariant. Brand values only after validation.
- Add exports only when another module actually uses them. Prefer small private helpers; do not preserve obsolete APIs for hypothetical use.
- Run `npm run format` to normalize source whitespace.

## Scientific integrity and privacy

- Read [the supported format](docs/vcf-supported-format.md) and [scientific invariants](docs/scientific-invariants.md) before changing parsing or classification.
- Never silently discard malformed rows, hide diagnostics or classify only the first ALT allele.
- Preserve record-level counting and documented classification semantics unless a deliberate, reviewed contract change updates UI, API, tests and docs together.
- Add a regression test for every parser bug. Run `npm run test:science` and `npm run check:artifacts` for scientific changes; see [scientific verification](docs/scientific-verification.md) for independent reference and mutation checks. Do not derive independent golden expectations from the implementation under test.
- Keep local uploads local. Preserve latest-load cancellation, byte bounds, same-origin worker isolation, safe CSV and pagination contracts; see [runtime reliability](docs/runtime-reliability.md). Do not log raw genomic content, coordinates, sample identifiers or INFO/genotypes, or submit them to external services without explicit authorization.
- Do not edit or delete original Galaxy, VCF and PDF artifacts to satisfy application tooling. Provenance and redistribution rights require human review.
- Treat biological conclusions and supported-format changes as human review decisions; automated checks do not certify scientific or clinical correctness.
