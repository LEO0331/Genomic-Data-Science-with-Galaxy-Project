## Change and acceptance criteria

- What changes, and why?
- What invariants could regress?
- What evidence establishes the expected behavior?

## Verification

- [ ] Quality Gate / required-quality is green (do not bypass failed or skipped jobs).
- [ ] Regression tests exercise failure cases, not just the happy path.
- [ ] Scientific expectations are independently justified if parser/classification changed.
- [ ] No real genomic content, sensitive identifiers, credentials or raw payloads in logs/reports.
- [ ] Dependency or artifact changes have explicit provenance and review.
- [ ] Deployment/runtime limitations and any checks not executed are stated.

## Remaining risks / human review

Describe outstanding advisory debt, changes to scientific semantics, authorization or data redistribution questions, and any manual configuration required. Do not claim a deployment is successful until remote readiness and smoke checks pass.
