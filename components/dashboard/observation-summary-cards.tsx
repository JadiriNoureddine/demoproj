import type { DomainCount, DomainSummary } from "@/lib/dashboard/observations";
import type { Domain } from "@/types/observation";

const DOMAIN_CARDS: Record<Domain, { title: string; color: string }> = {
  "Sécurité (SOR)": { title: "SOR · Sécurité", color: "#31596c" },
  Environnement: { title: "EOR · Environnement", color: "#087d7d" },
  Santé: { title: "Santé", color: "#ae6838" },
};

function subtitle(domains: DomainCount[]): string {
  const names = domains.filter((d) => d.total > 0).map((d) => (d.domain === "Sécurité (SOR)" ? "sécurité" : d.domain.toLowerCase()));
  if (names.length === 0) return "Aucune observation sur la période";
  const text = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} et ${names.at(-1)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function ObservationSummaryCards({ summary }: { summary: DomainSummary }) {
  const shown = summary.domains.filter((d) => d.domain !== "Santé" || d.total > 0);
  return (
    <section aria-labelledby="dash-obs-title" className="mt-6">
      <h2 id="dash-obs-title" className="text-lg font-bold">Observations</h2>
      <p className="text-[13px] text-ink-muted">Selon le chantier et les dates sélectionnés</p>
      <div className={`mt-3 grid gap-3 sm:grid-cols-2 ${shown.length > 2 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <div className="rounded-xl bg-[#153a50] p-4 text-white">
          <p className="text-[11px] font-bold tracking-[0.14em]">OBSERVATIONS HSE</p>
          <p className="mt-1 text-[34px] leading-tight font-bold tabular-nums">{summary.total}</p>
          <p className="text-[13px] text-white/75">{subtitle(summary.domains)}</p>
        </div>
        {shown.map((d) => (
          <div key={d.domain} className="rounded-xl border border-line bg-white p-4" style={{ borderTop: `3px solid ${DOMAIN_CARDS[d.domain].color}` }}>
            <p className="text-[12px] font-bold tracking-wide text-ink-muted uppercase">{DOMAIN_CARDS[d.domain].title}</p>
            <p className="mt-1 text-[30px] leading-tight font-bold tabular-nums">{d.total}</p>
            <p className="text-[13px] text-ink-muted">
              {d.anomalies} anomalie{d.anomalies > 1 ? "s" : ""} · {d.goodPractices} bonne{d.goodPractices > 1 ? "s" : ""} pratique{d.goodPractices > 1 ? "s" : ""}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
