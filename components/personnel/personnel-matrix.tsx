"use client";

import { SiteName } from "@/components/sites/site-name";
import { TrainingStatusCard } from "@/components/personnel/training-status-card";
import { TRAINING_CATEGORIES } from "@/data/training-categories";
import { fullName, matrixName, trainingKey } from "@/lib/personnel/personnel-logic";
import type { Person, PersonTraining, TrainingCategory } from "@/types/personnel";

const STICKY_SHADOW = "shadow-[2px_0_4px_rgb(0_0_0/0.05)]";

/**
 * Matrice personnel × 24 rubriques. Le défilement (horizontal et vertical) se fait dans le
 * conteneur : la colonne « Nom & prénom » et l'en-tête restent visibles.
 */
export function PersonnelMatrix({
  people,
  trainings,
  today,
  onPerson,
  onTraining,
}: {
  people: Person[];
  /** Index des suivis par couple personne / rubrique. */
  trainings: Map<string, PersonTraining>;
  today: string;
  onPerson: (person: Person) => void;
  onTraining: (person: Person, category: TrainingCategory) => void;
}) {
  return (
    <div
      className="max-h-[min(70vh,640px)] overflow-auto overscroll-contain border-t border-line-soft"
      tabIndex={0}
      role="region"
      aria-label="Matrice du personnel et des 24 rubriques de formation"
      data-testid="personnel-matrix"
    >
      <table className="w-max min-w-full border-separate border-spacing-0 text-left">
        <thead>
          <tr className="text-xs font-semibold text-ink-soft">
            <th
              scope="col"
              className={`sticky top-0 left-0 z-30 w-[150px] min-w-[150px] bg-[#e5f0f2] px-3 py-4 align-top sm:w-[220px] sm:min-w-[220px] sm:px-4 ${STICKY_SHADOW}`}
            >
              Nom &amp; prénom
            </th>
            {["CIN", "Fonction", "Entreprise"].map((label) => (
              <th key={label} scope="col" className="sticky top-0 z-20 min-w-[120px] bg-[#e5f0f2] px-3 py-4 align-top">
                {label}
              </th>
            ))}
            {TRAINING_CATEGORIES.map((c) => (
              <th
                key={c.id}
                scope="col"
                data-category={c.id}
                className="sticky top-0 z-20 w-[174px] min-w-[174px] max-w-[240px] bg-[#e5f0f2] px-3 py-4 align-top leading-snug"
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {people.map((p) => (
            <tr key={p.id} className="group" data-person={p.id}>
              <th
                scope="row"
                className={`sticky left-0 z-10 w-[150px] min-w-[150px] border-b border-line-soft bg-white px-3 py-4 align-top font-normal group-hover:bg-[#fbfcfc] sm:w-[220px] sm:min-w-[220px] sm:px-4 ${STICKY_SHADOW}`}
              >
                <button
                  type="button"
                  onClick={() => onPerson(p)}
                  className="text-left text-sm font-semibold text-[#166b57] hover:underline focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none"
                  aria-label={`Ouvrir la fiche de ${fullName(p)}`}
                >
                  {matrixName(p)}
                </button>
                <span className="mt-1 block text-xs text-ink-muted"><SiteName id={p.siteId} /></span>
              </th>
              <td className="border-b border-line-soft px-3 py-4 align-top font-mono text-sm">{p.cin}</td>
              <td className="border-b border-line-soft px-3 py-4 align-top text-sm">{p.jobTitle}</td>
              <td className="border-b border-line-soft px-3 py-4 align-top text-sm">{p.company}</td>
              {TRAINING_CATEGORIES.map((c) => {
                const t = trainings.get(trainingKey(p.id, c.id));
                return (
                  <td key={c.id} className="border-b border-line-soft px-2 py-3 align-top">
                    <TrainingStatusCard
                      training={t}
                      attachmentCount={t?.attachmentIds.length ?? 0}
                      today={today}
                      label={`${c.label} — ${fullName(p)}`}
                      onClick={() => onTraining(p, c)}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
