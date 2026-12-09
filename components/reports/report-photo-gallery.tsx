import { ReportImage } from "@/components/reports/report-image";
import type { ReportPhotoEntry } from "@/types/report";

/** Photos avant / après : taille limitée, proportions conservées, « Photo non disponible » sinon. */
export function ReportPhotoGallery({ photos }: { photos: ReportPhotoEntry[] }) {
  if (!photos.length) return null;
  return (
    <div className="space-y-4">
      {photos.map((p) => (
        <figure key={p.observationId} className="report-avoid-break m-0 rounded-lg border border-[#e3e9eb] p-3">
          <figcaption className="mb-2 text-[12px] leading-snug">
            <strong className="text-[#112d3e]">{p.observationId}</strong>
            <span className="text-ink-soft"> — {p.caption.slice(p.observationId.length + 3)}</span>
          </figcaption>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Avant / constat", ref: p.before, empty: "Photo non disponible" },
              { label: "Après / correction", ref: p.after, empty: p.expectsAfter ? "Photo non disponible" : "Sans objet — bonne pratique" },
            ].map((panel) => (
              <div key={panel.label}>
                <div className="flex h-[150px] items-center justify-center overflow-hidden rounded border border-[#dce3e7] bg-[#f4f7f8] print:h-[55mm]">
                  <ReportImage imageRef={panel.ref} alt={`${p.observationId} — ${panel.label}`} emptyLabel={panel.empty} />
                </div>
                <p className="mt-1 text-center text-[11px] font-semibold">{panel.label}</p>
              </div>
            ))}
          </div>
        </figure>
      ))}
    </div>
  );
}
