import { getVariantSummary, VARIANT_TYPES, type VariantRecord } from "@/lib/vcf";

type VariantSummaryCardsProps = {
  variants: VariantRecord[];
};

export function VariantSummaryCards({ variants }: VariantSummaryCardsProps) {
  const summary = getVariantSummary(variants);
  const stats = [
    { label: "Total Variants", value: summary.totalVariants },
    ...VARIANT_TYPES.filter((type, index) => index < 4 || summary.typeCounts[type] > 0)
      .map(type => ({ label: type, value: summary.typeCounts[type] })),
    { label: "Unique Chromosomes", value: summary.uniqueChromosomes }
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {stats.map((stat) => (
        <article key={stat.label} className="card-surface p-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)]">{stat.label}</p>
          <p className="mono-data mt-2 text-2xl text-[var(--accent)]">{stat.value}</p>
        </article>
      ))}
    </div>
  );
}
