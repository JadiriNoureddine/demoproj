"use client";

import { useMemo, useRef, useState } from "react";
import { FlaskConical, SearchX, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { PersonnelDetailsModal } from "@/components/personnel/personnel-details-modal";
import { PersonnelFilters } from "@/components/personnel/personnel-filters";
import { PersonnelForm, type PersonFormMode } from "@/components/personnel/personnel-form";
import { PersonnelMatrix } from "@/components/personnel/personnel-matrix";
import { PersonnelRecycleBin } from "@/components/personnel/personnel-recycle-bin";
import { TrainingDetailsModal } from "@/components/personnel/training-details-modal";
import { TRAINING_CATEGORIES } from "@/data/training-categories";
import { usePersonnel, usePersonnelAttachments, useTrainings } from "@/hooks/use-personnel";
import { useToday } from "@/hooks/use-today";
import { CinConflictError, moveToTrash, restorePerson } from "@/lib/personnel/personnel-actions";
import { comparePeople, fullName, indexTrainings, isActive, matchesSearch, trainingKey } from "@/lib/personnel/personnel-logic";
import { invalidateAll } from "@/lib/storage/collection";
import type { Site } from "@/types/observation";
import type { Person, TrainingCategory } from "@/types/personnel";

export function PersonnelPage() {
  const today = useToday();
  const personnelSnap = usePersonnel();
  const trainingsSnap = useTrainings();
  const attachmentsSnap = usePersonnelAttachments();
  const ready = personnelSnap.ready && trainingsSnap.ready && attachmentsSnap.ready;
  const people = personnelSnap.items;

  const [site, setSite] = useState<Site | "">("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<PersonFormMode | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [trainingTarget, setTrainingTarget] = useState<{ personId: string; category: TrainingCategory; fromDetails: boolean } | null>(null);
  const [trashing, setTrashing] = useState<Person | null>(null);
  const matrixRef = useRef<HTMLElement>(null);

  const trainings = useMemo(() => indexTrainings(trainingsSnap.items), [trainingsSnap.items]);
  const attachments = useMemo(() => new Map(attachmentsSnap.items.map((a) => [a.id, a])), [attachmentsSnap.items]);
  const byId = (id: string | null | undefined) => (id ? (people.find((p) => p.id === id) ?? null) : null);

  const rows = useMemo(
    () => people.filter((p) => isActive(p) && (!site || p.siteId === site) && matchesSearch(p, search)).sort(comparePeople),
    [people, site, search],
  );
  const trash = useMemo(
    () => people.filter((p) => !isActive(p)).sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? "")),
    [people],
  );
  const attachmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of trash) {
      map.set(p.id, TRAINING_CATEGORIES.reduce((n, c) => n + (trainings.get(trainingKey(p.id, c.id))?.attachmentIds.length ?? 0), 0));
    }
    return map;
  }, [trash, trainings]);

  const details = byId(detailsId);
  const trainingPerson = byId(trainingTarget?.personId);

  function refresh() {
    // Relit les données enregistrées (autre onglet, modification manuelle) sans rien effacer.
    invalidateAll();
    toast.success("Matrice actualisée", { description: "Données relues depuis le stockage local de ce navigateur." });
  }

  function openTraining(person: Person, category: TrainingCategory, fromDetails = false) {
    setDetailsId(null);
    setTrainingTarget({ personId: person.id, category, fromDetails });
  }

  function closeTraining() {
    // Retour à la fiche lorsque la rubrique a été ouverte depuis celle-ci.
    if (trainingTarget?.fromDetails) setDetailsId(trainingTarget.personId);
    setTrainingTarget(null);
  }

  function restore(person: Person) {
    try {
      restorePerson(person);
      toast.success("Fiche restaurée", { description: `${fullName(person)} · rubriques et justificatifs récupérés` });
    } catch (error) {
      if (error instanceof CinConflictError) {
        toast.error("Restauration impossible : CIN déjà utilisée", { description: error.message });
        setForm({ kind: "restore", person });
        return;
      }
      toast.error("Restauration impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  function confirmTrash() {
    if (!trashing) return;
    try {
      moveToTrash(trashing);
      setDetailsId(null);
      toast.success("Fiche déplacée vers la corbeille", { description: `${fullName(trashing)} · restaurable à tout moment` });
    } catch (error) {
      toast.error("Suppression impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-[34px]">Personnel et formations</h1>
      <p className="mt-1.5 text-ink-muted">Le terrain remonte. Votre équipe agit.</p>

      {ready && !personnelSnap.persistent ? (
        <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Le stockage local de ce navigateur est indisponible : les modifications ne seront pas conservées après le rechargement.
        </p>
      ) : null}

      <PersonnelFilters
        site={site}
        onSiteChange={setSite}
        search={search}
        onSearchChange={setSearch}
        onRefresh={refresh}
        onAdd={() => setForm({ kind: "create" })}
      />

      <section
        ref={matrixRef}
        className="mt-6 scroll-mt-24 overflow-hidden rounded-[15px] border border-[#e8ecee] bg-white shadow-card"
        aria-labelledby="per-matrix-count"
      >
        {!ready ? (
          <div className="space-y-2 p-5" aria-hidden>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-lg bg-surface-muted" />
            ))}
          </div>
        ) : (
          <>
            <p id="per-matrix-count" className="px-5 py-4 text-[13px] text-ink-muted" aria-live="polite">
              <strong className="text-ink">{rows.length} personne(s)</strong> · Faites défiler le tableau horizontalement pour voir les 24 rubriques.
            </p>
            {rows.length ? (
              <PersonnelMatrix
                people={rows}
                trainings={trainings}
                today={today}
                onPerson={(p) => setDetailsId(p.id)}
                onTraining={(p, c) => openTraining(p, c)}
              />
            ) : (
              <div className="flex flex-col items-center border-t border-line-soft px-6 py-14 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
                  <SearchX className="size-6" />
                </span>
                <p className="mt-4 font-bold">{people.some(isActive) ? "Aucune personne trouvée." : "Aucune personne enregistrée."}</p>
                <div className="mt-4">
                  {people.some(isActive) ? (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSite("");
                        setSearch("");
                      }}
                    >
                      Réinitialiser les filtres
                    </Button>
                  ) : (
                    <Button onClick={() => setForm({ kind: "create" })}>
                      <UserPlus /> Ajouter une personne
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {ready ? <PersonnelRecycleBin people={trash} attachmentCounts={attachmentCounts} onRestore={restore} /> : null}

      <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-ink-muted">
        <FlaskConical className="size-3.5" /> Version de démonstration · Données fictives · Suivi administratif non réglementaire
      </p>

      <PersonnelForm
        mode={form}
        defaultSite={site}
        onOpenChange={(open) => !open && setForm(null)}
        onSaved={(p) => {
          // Rend la fiche visible si les filtres la masquaient.
          if ((site && p.siteId !== site) || !matchesSearch(p, search)) {
            setSite("");
            setSearch("");
          }
        }}
      />
      <PersonnelDetailsModal
        person={details}
        trainings={trainings}
        today={today}
        onOpenChange={(open) => !open && setDetailsId(null)}
        onEdit={(p) => {
          setDetailsId(null);
          setForm({ kind: "edit", person: p });
        }}
        onConsult={(p) => {
          setDetailsId(null);
          setSite(p.siteId);
          setSearch(p.cin);
          requestAnimationFrame(() => matrixRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        }}
        onTrash={setTrashing}
        onTraining={(p, c) => openTraining(p, c, true)}
      />
      <TrainingDetailsModal
        target={trainingPerson && trainingTarget ? { person: trainingPerson, category: trainingTarget.category } : null}
        training={trainingTarget ? trainings.get(trainingKey(trainingTarget.personId, trainingTarget.category.id)) : undefined}
        attachments={attachments}
        onOpenChange={(open) => !open && closeTraining()}
      />
      <ConfirmDialog
        open={!!trashing}
        onOpenChange={(open) => !open && setTrashing(null)}
        title="Déplacer cette fiche vers la corbeille ?"
        description={
          trashing ? (
            <>
              <strong>{fullName(trashing)}</strong> sera retiré(e) de la matrice. Ses 24 rubriques, échéances et justificatifs sont
              conservés et la fiche pourra être restaurée depuis la corbeille. Les observations et inspections qui le (la)
              mentionnent ne sont pas modifiées.
            </>
          ) : null
        }
        confirmLabel="Déplacer vers la corbeille"
        onConfirm={confirmTrash}
      />
    </div>
  );
}
