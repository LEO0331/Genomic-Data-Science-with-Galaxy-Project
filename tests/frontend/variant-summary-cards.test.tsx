import { render, screen } from "@testing-library/react";
import { VariantSummaryCards } from "@/components/VariantSummaryCards";
import { parseVcf } from "@/lib/vcf";

const parsed = parseVcf(`#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO
chr1\t10\trs1\tA\tG\t99\tPASS\tDP=20
chr1\t11\t.\tA\tAT\t50\tPASS\tDP=10
chr2\t12\t.\tAT\tA\t.\tq10\tDP=8
chr3\t13\t.\tAT\tGC\t.\tPASS\tDP=7`);
if (!parsed.ok) throw new Error(parsed.error);
const variants = parsed.variants;

describe("VariantSummaryCards", () => {
  it("shows summary numbers by type", () => {
    render(<VariantSummaryCards variants={variants} />);

    expect(screen.getByText("Total Variants")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("SNP")).toBeInTheDocument();
    expect(screen.getByText("Insertion")).toBeInTheDocument();
    expect(screen.getByText("Deletion")).toBeInTheDocument();
    expect(screen.getByText("Complex")).toBeInTheDocument();
    expect(screen.getByText("Unique Chromosomes")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
