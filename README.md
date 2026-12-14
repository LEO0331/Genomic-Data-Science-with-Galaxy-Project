# Genome Variant Case Study Explorer

A customer-facing web app for presenting genomic variant-calling results from a Galaxy workflow.

This project turns offline bioinformatics outputs into a clear, interactive web experience with:
- visual workflow storytelling
- in-browser VCF exploration
- downloadable project artifacts

## Product Positioning

This is an **interactive web presentation and VCF exploration tool** built on top of results generated in Galaxy.

It is designed for:
- bioinformatics project demos
- portfolio/case-study presentation
- stakeholder-friendly result review

## What You Can Do

- Explore the workflow steps on `/workflow`
- Open and filter variant records on `/variants`
- Load bundled sample VCF data or upload a local `.vcf`
- Export filtered results to CSV
- Download published project artifacts on `/downloads`

## What This App Is Not

- Not an online Galaxy replacement
- Not a raw FASTQ/BAM processing platform
- Not a server-side variant-calling service

All heavy genomic computation (QC, alignment, calling, filtering, annotation) is performed outside this app.

See [VCF supported format and counting policy](docs/vcf-supported-format.md) for validation, classification and strict/permissive parsing behavior.

## Core Workflow Context

The source analysis pipeline includes:
- FastQC
- Bowtie2
- BAM processing (read groups, merge, filtering, duplicate marking, cleanup)
- FreeBayes
- VCFfilter
- ANNOVAR

## Tech Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Client-side VCF parsing
- Deployable on Vercel

## Local Development

```bash
npm ci
npm run dev
```

Open: [http://localhost:3000](http://localhost:3000)

## Quality Checks

```bash
npm run check:static
npm run build
npm run coverage
npm run test:e2e
```

Coverage is enforced at **>=85%** for frontend and backend lanes.

Static checks include strict TypeScript, type-aware ESLint, source whitespace normalization, compiler-backed unused-export checks, and AST-based VCF import-boundary checks. Run `npm run format` to normalize whitespace. See [AGENTS.md](AGENTS.md) and [scientific invariants](docs/scientific-invariants.md). The focused checks do not replace a full formatter or dependency/dead-file analyzer.

Scientific verification: see [test layers and reproducibility](docs/scientific-verification.md). Run `npm run test:science` and `npm run check:artifacts`; independent pysam and targeted Stryker lanes have separate installation instructions.

Runtime safeguards: [worker isolation, bounded UTF-8 reads, cancellation, CSV safety and pagination](docs/runtime-reliability.md). Run `npm run test:runtime` and `npm run benchmark:vcf` for focused verification.

## CI/CD

[CI governance and agent feedback](docs/ci-governance.md): the Quality Gate aggregates all existing checks and dependency non-regression into the stable `required-quality` status. Weekly extended verification reports outstanding advisory debt. Repository owner must activate branch protection and configure Vercel release authorization.

- Required Quality Gate: `.github/workflows/quality.yml`
- Extended verification: `.github/workflows/extended-verification.yml`
- Scientific verification: `.github/workflows/scientific-verification.yml`
- Static analysis: `.github/workflows/static-analysis.yml`
- Lighthouse CI: `.github/workflows/lighthouse-ci.yml`
- E2E CI (Playwright): `.github/workflows/e2e.yml`
- Unit coverage CI: `.github/workflows/test-coverage.yml`
- Deployment (Vercel): `.github/workflows/deploy.yml`

Required deployment secrets:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

GitHub-triggered production deployment runs only after successful master Quality Gate verification. Vercel production deploys are submitted without an indefinite CLI wait and then
checked for a **READY** status. The workflow fails on a **BLOCKED**, **ERROR**, or
timed-out deployment, even if local builds and tests pass.

If Vercel reports `The deployment was blocked because the commit author doesn’t
have permission to create deployments for this project`, verify that the
commit author's GitHub account is connected to the Vercel team/project:
[Vercel Account Authentication](https://vercel.com/account/settings/authentication).
For a private repository on a Hobby team, the author must be the team's owner;
on a Pro team, the author needs project/team access. Also verify that the
GitHub commit email resolves to the connected account. Changing the CI token
or increasing the timeout will not bypass Vercel authorization.

## Public Artifacts

Bundled web-safe artifacts:
- `public/galaxy-workflow.ga`
- `public/galaxy-project.pdf`
- `public/filtered-variants.vcf`

## Privacy and Data Handling

- Uploaded VCF files are parsed in-browser.
- No raw sequencing compute is executed online by this app.
- For production use, do not upload sensitive or regulated genomic data unless your hosting and compliance requirements are fully addressed.
