import { formatDate } from "@/lib/dates";
import type { DocumentSummary } from "@/lib/dashboard/documents";
import type { DocumentTone } from "@/types/equipment";

const CARDS: Array<{ tone: DocumentTone; label: string; bg: string; fg: string }> = [
  { tone: "green", label: "Valides / sans échéance", bg: "#e4f1e9", fg: "#286c51" },
  { tone: "orange", label: "À renouveler sous 10 jours", bg: "#fff3d7", fg: "#976e20" },
  { tone: "red", label: "Expirés ou manquants", bg: "#fce8e3", fg: "#9c4937" },
  { tone: "grey", label: "À renseigner / non applicables", bg: "#e9edf0", fg: "#596a74" },
];

export function EquipmentDocumentSummary({ summary, today }: { summary: DocumentSummary; today: string }) {
  return (
    <section aria-labelledby="dash-docs-title" className="mt-6">
      <h2 id="dash-docs-title" className="text-lg font-bold">Documents des équipements</h2>
      <p className="text-[13px] text-ink-muted">
        Statuts actuels au {formatDate(today)} · {summary.equipmentCount} matériel{summary.equipmentCount > 1 ? "s" : ""} actif{summary.equipmentCount > 1 ? "s" : ""}, {summary.total} document{summary.total > 1 ? "s" : ""} configuré{summary.total > 1 ? "s" : ""} · matériels archivés exclus · non filtrés par les dates
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map((c) => (
          <div key={c.tone} className="rounded-xl p-4" style={{ background: c.bg, color: c.fg }}>
            <p className="text-[28px] leading-tight font-bold tabular-nums">{summary.counts[c.tone]}</p>
            <p className="mt-1 text-[13px] font-semibold">{c.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
