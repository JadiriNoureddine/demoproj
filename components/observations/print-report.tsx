"use client";

import { createPortal } from "react-dom";
import { StoredImage } from "@/components/observations/stored-image";
import { detailFields } from "@/components/observations/observation-fields";
import { formatDate } from "@/lib/dates";
import { usePrintSlot } from "@/hooks/use-print-slot";
import type { Observation } from "@/types/observation";

/**
 * Rapport imprimable, monté dans <body> et masqué à l'écran.
 * La feuille de style d'impression n'affiche que ce bloc (voir globals.css).
 */
export function PrintReport({ observation, printedOn }: { observation: Observation; printedOn: string }) {
  const active = usePrintSlot();
  if (typeof document === "undefined" || !active) return null;
  const a = observation.type === "anomalie" ? observation : null;
  const fields = detailFields(observation).filter((f) => f.label !== "Référence");

  return createPortal(
    <div className="print-report" aria-hidden>
      <header className="flex items-end justify-between border-b-2 border-[#237343] pb-3">
        <div>
          <p className="text-[26pt] leading-none font-light tracking-[-0.1em] text-[#52615b]">
            G<b className="font-bold text-[#237343]">M</b>C
          </p>
          <p className="mt-1 text-[7pt] tracking-[0.08em] text-[#237343]">LA GÉNÉRALE DES MINES ET CARRIÈRES</p>
        </div>
        <div className="text-right">
          <p className="text-[9pt] font-bold tracking-[0.15em] text-[#687780]">SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
          <p className="text-[16pt] font-bold">Rapport d&apos;observation</p>
          <p className="text-[10pt]">
            {observation.id} · imprimé le {formatDate(printedOn)}
          </p>
        </div>
      </header>

      <section className="print-avoid-break mt-5">
        <h2 className="mb-1 text-[9pt] font-bold tracking-[0.12em] text-[#687780] uppercase">Description</h2>
        <p className="text-[12pt] leading-snug font-semibold">{observation.description}</p>
      </section>

      <table className="print-avoid-break mt-4 w-full border-collapse text-[10pt]">
        <tbody>
          {Array.from({ length: Math.ceil(fields.length / 2) }, (_, i) => fields.slice(i * 2, i * 2 + 2)).map((pair, i) => (
            <tr key={i}>
              {pair.map((f) => (
                <td key={f.label} className="w-1/2 border border-[#dce3e7] px-2.5 py-1.5 align-top">
                  <span className="block text-[8pt] text-[#687780]">{f.label}</span>
                  <span className="font-semibold">{f.value}</span>
                </td>
              ))}
              {pair.length === 1 ? <td className="border border-[#dce3e7]" /> : null}
            </tr>
          ))}
        </tbody>
      </table>

      {a ? (
        <section className="print-avoid-break mt-4 rounded border border-[#dce3e7] p-3">
          <h2 className="mb-1 text-[9pt] font-bold tracking-[0.12em] text-[#687780] uppercase">Action corrective</h2>
          <p className="text-[10.5pt]">{a.correction?.description ?? "Aucune action corrective enregistrée."}</p>
          {a.correction ? (
            <p className="mt-1 text-[8.5pt] text-[#687780]">Enregistrée le {formatDate(a.correction.recordedAt)}</p>
          ) : null}
        </section>
      ) : null}

      <section className="print-avoid-break mt-4 grid grid-cols-2 gap-4">
        {[
          { title: "Avant / constat", ref: observation.photoId, empty: "Photo du constat non fournie" },
          {
            title: "Après / correction",
            ref: a?.correction?.photoId ?? null,
            empty: a ? "Photo de correction non fournie" : "Sans objet — bonne pratique",
          },
        ].map((panel) => (
          <figure key={panel.title} className="m-0">
            <div className="flex h-[62mm] items-center justify-center overflow-hidden rounded border border-[#dce3e7] bg-[#f1f5f7]">
              <StoredImage imageRef={panel.ref} alt={panel.title} className="object-contain" emptyLabel={panel.empty} />
            </div>
            <figcaption className="mt-1 text-center text-[9pt] font-semibold">{panel.title}</figcaption>
          </figure>
        ))}
      </section>

      <section className="print-avoid-break mt-6 grid grid-cols-2 gap-4 text-[9pt]">
        {["Visa du responsable HSE", "Visa du responsable de l'action"].map((label) => (
          <div key={label} className="h-[24mm] rounded border border-[#dce3e7] p-2 text-[#687780]">
            {label}
          </div>
        ))}
      </section>

      <footer className="mt-6 border-t border-[#dce3e7] pt-2 text-[8pt] text-[#687780]">
        GMC · Pilotage HSE — Version de démonstration · données fictives
      </footer>
    </div>,
    document.body,
  );
}
