import { filterVariants, getVariantSummary, parseVcf, variantsToCsv } from "@/lib/vcf";

const header = "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO";
const row = (ref: string, alt: string, pos = "100", chrom = "chr1", qual = ".") =>
  [chrom, pos, ".", ref, alt, qual, "PASS", "DP=10"].join("\t");
const parse = (...rows: string[]) => parseVcf([header, ...rows].join("\n"));
function records(...rows: string[]) {
  const result = parse(...rows);
  if (!result.ok) throw new Error(result.error);
  return result.variants;
}

describe("VCF supported subset", () => {
  it.each([
    ["A", "G", "SNP"], ["A", "AT", "Insertion"], ["AT", "A", "Deletion"],
    ["AT", "GC", "Complex"], ["A", ".", "Missing ALT"], ["A", "*", "Spanning deletion"],
    ["A", "<DEL>", "Symbolic"], ["A", "G,AT", "Mixed"], ["A", "G,T", "SNP"],
    ["A", "A", "No change"], ["AC", "GTA", "Complex"], ["TA", "GA", "SNP"],
    ["AC", "ATC", "Insertion"], ["ATC", "AC", "Deletion"], ["a", "G", "SNP"],
    ["N", "A", "Complex"], ["A", "N", "Complex"], ["A", "*,G", "Mixed"]
  ])("classifies %s > %s as %s", (ref, alt, type) => {
    expect(records(row(ref, alt))[0]?.type).toBe(type);
  });

  it.each(["0", "-1", "100abc", "1.2", "1e3", "9007199254740992", ""] )("rejects invalid position %s", pos => {
    expect(parse(row("A", "G", pos))).toMatchObject({ ok: false, diagnostics: { rejectedRecords: 1, issues: [{ code: "POSITION", line: 2 }] } });
  });

  it.each(["", ".", "AX"])("rejects invalid REF %s", ref => {
    expect(parse(row(ref, "G"))).toMatchObject({ ok: false, diagnostics: { issues: [{ code: "REF" }] } });
  });
  it.each(["", "G,", ".,G", "A[chr2:3[", "X"])("rejects invalid or unsupported ALT %s", alt => {
    expect(parse(row("A", alt))).toMatchObject({ ok: false, diagnostics: { issues: [{ code: "ALT" }] } });
  });
  it.each(["", ".", "chr 1", "chr:1"])("rejects invalid chromosome %s", chrom => {
    expect(parse(row("A", "G", "1", chrom))).toMatchObject({ ok: false, diagnostics: { issues: [{ code: "CHROM" }] } });
  });
  it.each(["", "-1", "NaN", "1e999", "a b"])("rejects invalid quality %s", qual => {
    expect(parse(row("A", "G", "1", "chr1", qual))).toMatchObject({ ok: false, diagnostics: { issues: [{ code: "FIELD" }] } });
  });
  it("accepts numerical quality and missing optional values", () => {
    expect(records(row("A", "G", "1", "chr1", "2.5e1"))[0]?.qual).toBe("2.5e1");
    expect(records("chr1\t1\t.\tA\tG\t.\t.\t.")[0]).toMatchObject({ id: ".", qual: ".", filter: ".", info: "." });
  });
  it("rejects too few and too many columns", () => {
    expect(parse("chr1\t1").ok).toBe(false);
    expect(parse(row("A", "G") + "\textra").ok).toBe(false);
  });
  it.each(["", "not-a-vcf", "##fileformat=VCFv4.2", "#CHROM\tPOS", "#comment\n" + header,
    header + "\n" + header, header + "\n##late", row("A","G") + "\n" + header,
    header + "\tFORMAT", header + "\tWRONG\tsample", header + "\tFORMAT\ts\ts", header + "\tFORMAT\t"])
    ("rejects invalid document/header %s", input => expect(parseVcf(input).ok).toBe(false));
  it("accepts header-only, metadata, CRLF, BOM and genotype columns", () => {
    expect(parseVcf(header)).toMatchObject({ ok: true, variants: [] });
    expect(parseVcf("\uFEFF##fileformat=VCFv4.2\r\n" + header + "\tFORMAT\tsample\r\n" + row("A","G") + "\tGT\t0/1\r\n")).toMatchObject({ ok: true, diagnostics: { acceptedRecords: 1 } });
  });
  it("strict mode rejects mixed valid/invalid inputs; permissive mode reports losses", () => {
    const input = [header, row("A", "G"), row("A", "G", "NaN")].join("\n");
    expect(parseVcf(input)).toMatchObject({ ok: false, diagnostics: { inputRecords: 2, acceptedRecords: 1, rejectedRecords: 1 } });
    expect(parseVcf(input, "permissive")).toMatchObject({ ok: true, variants: [{ type: "SNP" }], diagnostics: { inputRecords: 2, acceptedRecords: 1, rejectedRecords: 1 } });
    expect(parseVcf(header + "\ninvalid", "permissive").ok).toBe(false);
    expect(parseVcf("invalid", "permissive").ok).toBe(false);
  });
  it("bounds diagnostics without losing total counts", () => {
    const result = parse(...Array.from({ length: 105 }, () => "invalid"));
    expect(result.diagnostics).toMatchObject({ inputRecords: 105, rejectedRecords: 105, omittedIssues: 5 });
    expect(result.diagnostics.issues).toHaveLength(100);
  });
  it("filters, reconciles record counts and escapes CSV", () => {
    const variants = records(row("A","G"), row("A","AT"), row("AT","A","2","chr2"), row("AT","GC"), row("A","G,AT"));
    expect(filterVariants(variants, " CHR1 ", "ALL", "ALL")).toHaveLength(4);
    expect(filterVariants(variants, "", "ALL", "Mixed")).toHaveLength(1);
    expect(filterVariants(variants, "", "chr9", "ALL")).toHaveLength(0);
    expect(filterVariants(variants, "notfound", "ALL", "ALL")).toHaveLength(0);
    const summary = getVariantSummary(variants);
    expect(summary).toMatchObject({ totalVariants: 5, snpCount: 1, insertionCount: 1, deletionCount: 1, complexCount: 1, otherCount: 1, uniqueChromosomes: 2 });
    expect(Object.values(summary.typeCounts).reduce((a,b) => a+b, 0)).toBe(summary.totalVariants);
    const csv = variantsToCsv(records("chr1\t1\t.\tA\tG,AT\t.\tPASS\tNOTE=a\"b"));
    expect(csv).toBe('chrom,pos,id,ref,alt,qual,filter,info,type\n"chr1","1",".","A","G,AT",".","PASS","NOTE=a""b","Mixed"');
  });
});
