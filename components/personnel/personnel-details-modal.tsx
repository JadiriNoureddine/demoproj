"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { ListChecks, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { TONE_STYLES } from "@/components/equipment/document-status-card";
import { PERSONNEL_DISCLAIMER } from "@/data/personnel-config";
import { TRAINING_CATEGORIES } from "@/data/training-categories";
import { formatDate } from "@/lib/dates";
import type { StatusTone } from "@/lib/expiration";
import { attachmentsLabel, fullName, summarizeTrainings, trainingKey, trainingStatus } from "@/lib/personnel/personnel-logic";
import { cn } from "@/lib/utils";
import type { Person, PersonTraining, TrainingCategory } from "@/types/personnel";

const SUMMARY: Array<{ tone: StatusTone; label: string }> = [
  { tone: "green", label: "Valides" },
  { tone: "orange", label: "Échéances proches" },
  { tone: "red", label: "Expirées ou manquantes" },
  { tone: "grey", label: "Non concernées ou à renseigner" },
];

/** Fiche détaillée d'une personne : identité, synthèse des 24 rubriques et actions. */
export function PersonnelDetailsModal({
  person,
  trainings,
  today,
  onOpenChange,
  onEdit,
  onConsult,
  onTrash,
  onTraining,
}: {
  person: Person | null;
  trainings: Map<string, PersonTraining>;
  today: string;
  onOpenChange: (open: boolean) => void;
  onEdit: (person: Person) => void;
  /** « Consulter les formations » : affiche la personne dans la matrice. */
  onConsult: (person: Person) => void;
  onTrash: (person: Person) => void;
  onTraining: (person: Person, category: TrainingCategory) => void;
}) {
  return (
    <Dialog open={!!person} onOpenChange={onOpenChange}>
      {person ? (
        <DialogContent size="xl" title={fullName(person)} description={`${person.jobTitle} · ${person.company}`}>
          <DialogBody className="space-y-6">
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-surface-subtle p-4 text-sm lg:grid-cols-5">
              {[
                ["Nom et prénom", fullName(person)],
                ["CIN", person.cin],
                ["Fonction", person.jobTitle],
                ["Entreprise", person.company],
                ["Chantier", siteNameOf(person.siteId)],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-ink-muted">{label}</dt>
                  <dd className={cn("font-semibold break-words", label === "CIN" && "font-mono")}>{value}</dd>
                </div>
              ))}
            </dl>

            <Summary person={person} trainings={trainings} today={today} />

            <section aria-labelledby="per-categories">
              <h3 id="per-categories" className="text-sm font-bold">
                Les 24 rubriques
              </h3>
              <p className="mt-1 text-xs text-ink-muted">Cliquez sur une rubrique pour consulter son échéance et ses justificatifs.</p>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TRAINING_CATEGORIES.map((c) => {
                  const t = trainings.get(trainingKey(person.id, c.id));
                  const status = trainingStatus(t, today);
                  const count = t?.attachmentIds.length ?? 0;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => onTraining(person, c)}
                        className="flex w-full items-start gap-3 rounded-lg border border-line bg-white px-3 py-2.5 text-left text-sm transition-colors hover:border-brand-teal/40 hover:bg-surface-subtle focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none"
                      >
                        <span className="w-6 shrink-0 text-xs font-semibold text-ink-faint">{c.displayOrder}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{c.label}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className={cn("inline-flex items-center gap-1.5 font-semibold", TONE_STYLES[status.tone].text)}>
                              <span className={cn("size-2 rounded-full", TONE_STYLES[status.tone].dot)} aria-hidden />
                              {status.label}
                            </span>
                            {t?.state === "avec_echeance" && t.expirationDate ? <span className="text-ink-soft">· {formatDate(t.expirationDate)}</span> : null}
                            <span className="text-ink-muted">· {attachmentsLabel(count)}</span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <p className="text-xs text-ink-muted">{PERSONNEL_DISCLAIMER}</p>
          </DialogBody>
          <DialogFooter className="sm:justify-between">
            <Button variant="destructive-outline" onClick={() => onTrash(person)}>
              <Trash2 /> Déplacer vers la corbeille
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => onOpenChange(false)}>
                <X /> Fermer
              </Button>
              <Button variant="secondary" onClick={() => onConsult(person)}>
                <ListChecks /> Consulter les formations
              </Button>
              <Button onClick={() => onEdit(person)}>
                <Pencil /> Modifier
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function Summary({ person, trainings, today }: { person: Person; trainings: Map<string, PersonTraining>; today: string }) {
  const summary = summarizeTrainings(person.id, trainings, today);
  return (
    <section aria-label="Synthèse des 24 rubriques">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SUMMARY.map(({ tone, label }) => (
          <div key={tone} className={cn("rounded-lg px-3 py-3", TONE_STYLES[tone].card)} data-summary={tone}>
            <p className="text-2xl font-bold">{summary[tone]}</p>
            <p className="text-xs font-semibold">{label}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-muted">Synthèse des {TRAINING_CATEGORIES.length} rubriques, calculée à la date du jour.</p>
    </section>
  );
}
