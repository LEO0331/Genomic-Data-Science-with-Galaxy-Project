import { classifyRecord } from "./classification";
import type { ParseDiagnostics, ParseIssue, ParseMode, ParseResult, VariantRecord } from "./types";
import { validateAlternates, validateChromosome, validatePosition, validateReference } from "./validation";

const REQUIRED_HEADER = ["#CHROM", "POS", "ID", "REF", "ALT", "QUAL", "FILTER", "INFO"];
const MAX_ISSUES = 100;

function hasFixedColumns(columns: string[]): columns is [string, string, string, string, string, string, string, string, ...string[]] {
  return columns.length >= REQUIRED_HEADER.length;
}

function parseRecord(line: string, lineNumber: number, expectedColumns: number): VariantRecord | ParseIssue {
  const fail = (code: ParseIssue["code"], message: string): ParseIssue => ({ line: lineNumber, code, message });
  const columns = line.split("\t");
  if (!hasFixedColumns(columns) || columns.length !== expectedColumns) return fail("COLUMNS", "Unexpected number of VCF columns.");
  const [chromRaw, posRaw, id, refRaw, altRaw, qual, filter, info] = columns;
  const chrom = validateChromosome(chromRaw);
  if (!chrom) return fail("CHROM", "Invalid chromosome.");
  const pos = validatePosition(posRaw);
  if (pos === undefined) return fail("POSITION", "Position must be a positive safe integer.");
  const ref = validateReference(refRaw);
  if (!ref) return fail("REF", "Invalid or missing reference allele.");
  const alt = validateAlternates(altRaw);
  if (!alt) return fail("ALT", "Invalid or unsupported alternate allele.");
  if ([id, qual, filter, info].some(value => !value || /\s/.test(value))) {
    return fail("FIELD", "Required VCF fields must not be empty or contain whitespace; use a dot for missing values.");
  }
  if (qual !== "." && (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(qual) || !Number.isFinite(Number(qual)))) {
    return fail("FIELD", "Quality must be a finite non-negative number or a dot.");
  }
  return { chrom, pos, id, ref, alt, qual, filter, info, type: classifyRecord(ref, alt) };
}

/** Parse the documented VCF subset; sample genotype columns are not interpreted. */
export function parseVcf(content: string, mode: ParseMode = "strict"): ParseResult {
  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/);
  const variants: VariantRecord[] = [];
  const issues: ParseIssue[] = [];
  let inputRecords = 0;
  let rejectedRecords = 0;
  let issueCount = 0;
  let headerColumns = 0;
  let fatalError: string | undefined;
  const addIssue = (issue: ParseIssue) => {
    issueCount++;
    if (issues.length < MAX_ISSUES) issues.push(issue);
  };
  const diagnostics = (): ParseDiagnostics => ({
    inputRecords, acceptedRecords: variants.length, rejectedRecords,
    issues, omittedIssues: issueCount - issues.length
  });
  const headerError = (line: number, message: string) => {
    fatalError ??= message;
    addIssue({ line, code: "HEADER", message });
  };

  for (const [index, line] of lines.entries()) {
    const lineNumber = index + 1;
    if (!line.trim()) continue;
    if (line.startsWith("##")) {
      if (headerColumns || inputRecords) headerError(lineNumber, "Invalid VCF: metadata after records or header.");
      continue;
    }
    if (line.startsWith("#CHROM")) {
      const cols = line.split("\t");
      if (headerColumns || inputRecords || !REQUIRED_HEADER.every((name, i) => cols[i] === name)
        || (cols.length > 8 && (cols[8] !== "FORMAT" || cols.length < 10 || cols.slice(9).some(name => !name || /\s/.test(name)) || new Set(cols.slice(9)).size !== cols.length - 9))) {
        headerError(lineNumber, "Invalid VCF: malformed or misplaced #CHROM header.");
      } else {
        headerColumns = cols.length;
      }
      continue;
    }
    if (line.startsWith("#")) {
      headerError(lineNumber, "Invalid VCF: unexpected header line.");
      continue;
    }
    inputRecords++;
    if (!headerColumns) {
      rejectedRecords++;
      headerError(lineNumber, "Invalid VCF: missing #CHROM header before data.");
      continue;
    }
    const record = parseRecord(line, lineNumber, headerColumns);
    if ("code" in record) {
      rejectedRecords++;
      addIssue(record);
    } else {
      variants.push(record);
    }
  }

  if (!content.trim()) {
    const error = "VCF file is empty.";
    addIssue({ line: 1, code: "EMPTY", message: error });
    return { ok: false, error, diagnostics: diagnostics() };
  }
  if (!headerColumns && !fatalError) headerError(1, "Invalid VCF: missing #CHROM header.");
  if (fatalError) return { ok: false, error: fatalError, diagnostics: diagnostics() };
  if (rejectedRecords && (mode === "strict" || variants.length === 0)) {
    return { ok: false, error: `Invalid VCF: ${rejectedRecords} rejected record(s).`, diagnostics: diagnostics() };
  }
  return { ok: true, variants, diagnostics: diagnostics() };
}
