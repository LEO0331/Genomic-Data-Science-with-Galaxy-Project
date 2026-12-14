"use client";

import { useEffect, useMemo, useState } from "react";
import { filterVariants, variantsToCsv, VARIANT_TYPES, type VariantRecord, type VariantType } from "@/lib/vcf";
import { VariantTable } from "@/components/VariantTable";
import { VariantSummaryCards } from "@/components/VariantSummaryCards";
import { VcfUploader } from "@/components/VcfUploader";
import { LatestLoad, parsedState, parseInWorker, type LoadState } from "@/lib/runtime/vcf-loader";
import { MAX_VCF_SIZE_BYTES, readBoundedText } from "@/lib/runtime/vcf-input";

const SAMPLE_VCF_PATH = "/filtered-variants.vcf";
const PAGE_SIZE = 100;
const EMPTY_VARIANTS: VariantRecord[] = [];

function downloadCsv(variants: VariantRecord[]) {
  const csv = variantsToCsv(variants);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "filtered-variants.csv";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function VariantExplorer() {
  const [state, setState] = useState<LoadState>({ phase: "idle" });
  const [loads] = useState(() => new LatestLoad());
  const [page, setPage] = useState(0);
  const variants = state.phase === "ready" ? state.variants : EMPTY_VARIANTS;
  const statusMessage = state.phase === "idle" ? "No VCF loaded yet." :
    state.phase === "loading" ? `Loading ${state.source}...` : state.message;
  useEffect(() => () => loads.cancel(), [loads]);
  const [search, setSearch] = useState("");
  const [chromosomeFilter, setChromosomeFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | VariantType>("ALL");

  const chromosomeOptions = useMemo(() => {
    return ["ALL", ...Array.from(new Set(variants.map((variant) => variant.chrom))).sort((a, b) => a.localeCompare(b))];
  }, [variants]);

  const filteredVariants = useMemo(() => {
    return filterVariants(variants, search, chromosomeFilter, typeFilter);
  }, [variants, search, chromosomeFilter, typeFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredVariants.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleVariants = filteredVariants.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  function begin(source: string) {
    const signal = loads.begin();
    setState({ phase: "loading", source });
    setSearch("");
    setChromosomeFilter("ALL");
    setTypeFilter("ALL");
    setPage(0);
    return signal;
  }

  function publish(signal: AbortSignal, next: LoadState) {
    if (loads.isCurrent(signal)) setState(next);
  }

  async function parse(input: Blob | string, source: string, signal: AbortSignal) {
    if (!loads.isCurrent(signal)) return;
    const reply = await parseInWorker(input, signal);
    publish(signal, reply.kind === "parsed" ? parsedState(reply.result, source) : { phase: "error", message: reply.message });
  }

  async function loadSampleVcf() {
    const signal = begin("sample VCF");
    // A separate timeout aborts the network request without revoking the
    // operation's lease, so a current timeout can still display an error.
    const timeout = AbortSignal.timeout(30_000);
    try {
      const requestSignal = AbortSignal.any([signal, timeout]);
      const response = await fetch(SAMPLE_VCF_PATH, { signal: requestSignal });
      if (!response.ok) {
        publish(signal, { phase: "error", message: "Sample VCF was not found in /public." });
        return;
      }
      const body = await readBoundedText(response.body, requestSignal);
      if (!body.ok) {
        publish(signal, { phase: "error", message: "Failed to read sample VCF within the size and time limits." });
        return;
      }
      await parse(body.text, "sample VCF", signal);
    } catch {
      publish(signal, { phase: "error", message: "Failed to load sample VCF." });
    }
  }

  async function handleFile(file: File) {
    const signal = begin(file.name);
    if (!file.name.toLowerCase().endsWith(".vcf")) {
      publish(signal, { phase: "error", message: "Invalid file type. Please upload a .vcf file." });
      return;
    }
    if (file.size > MAX_VCF_SIZE_BYTES) {
      publish(signal, { phase: "error", message: "File is too large. Please upload a VCF file under 10 MB." });
      return;
    }
    try {
      await parse(file, file.name, signal);
    } catch {
      publish(signal, { phase: "error", message: "Failed to read or parse local VCF file." });
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <VcfUploader onFileSelected={(file) => { void handleFile(file); }} />
        <div className="card-surface flex flex-col justify-between gap-3 p-5">
          <div>
            <h2 className="display-title text-2xl text-white">Load Built-In Sample</h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Use the filtered VCF artifact packaged from this Galaxy project.
            </p>
          </div>
          <button type="button" onClick={() => { void loadSampleVcf(); }} className="btn-primary w-fit">
            Load Sample VCF
          </button>
          <p role="status" aria-live="polite" className="mono-data text-xs text-[var(--text-muted)]">{statusMessage}</p>
          {state.phase === "loading" && <button type="button" className="btn-secondary w-fit" onClick={() => { loads.cancel(); setState({ phase: "idle" }); }}>Cancel load</button>}
        </div>
      </div>

      <VariantSummaryCards variants={filteredVariants} />

      <div className="card-surface grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <label className="text-sm text-[var(--text-muted)]">
          Search
          <input
            className="mono-data mt-1 w-full rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            placeholder="chr, pos, id, ref, alt, filter, info"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(0); }}
          />
        </label>

        <label className="text-sm text-[var(--text-muted)]">
          Chromosome
          <select
            className="mono-data mt-1 w-full rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            value={chromosomeFilter}
            onChange={(event) => { setChromosomeFilter(event.target.value); setPage(0); }}
          >
            {chromosomeOptions.map((chromosome) => (
              <option key={chromosome} value={chromosome}>
                {chromosome}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm text-[var(--text-muted)]">
          Variant Type
          <select
            className="mono-data mt-1 w-full rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            value={typeFilter}
            onChange={(event) => {
              const value = event.target.value;
              setPage(0);
              if (value === "ALL") setTypeFilter("ALL");
              else {
                const type = VARIANT_TYPES.find((candidate) => candidate === value);
                if (type !== undefined) setTypeFilter(type);
              }
            }}
          >
            {["ALL", ...VARIANT_TYPES].map((variantType) => (
              <option key={variantType} value={variantType}>
                {variantType}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => downloadCsv(filteredVariants)}
          disabled={filteredVariants.length === 0}
          className="btn-secondary disabled:cursor-not-allowed disabled:opacity-40"
        >
          Export CSV
        </button>
      </div>

      {filteredVariants.length > 0 && (
        <nav aria-label="Variant pagination" className="flex flex-wrap items-center gap-3 text-sm">
          <span>Showing {currentPage * PAGE_SIZE + 1}–{Math.min((currentPage + 1) * PAGE_SIZE, filteredVariants.length)} of {filteredVariants.length} records</span>
          <button type="button" className="btn-secondary disabled:opacity-40" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <span>Page {currentPage + 1} of {pageCount}</span>
          <button type="button" className="btn-secondary disabled:opacity-40" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>Next</button>
        </nav>
      )}
      <VariantTable variants={visibleVariants} />
    </div>
  );
}
