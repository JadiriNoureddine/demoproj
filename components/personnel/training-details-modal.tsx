"use client";

import { SiteName } from "@/components/sites/site-name";
import { siteNameOf } from "@/lib/sites/site-store";
import { useMemo, useState } from "react";
import { LoaderCircle, Save, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { TONE_STYLES } from "@/components/equipment/document-status-card";
import { AttachmentManager, type AttachmentItem } from "@/components/personnel/attachment-manager";
import { TrainingStatusCard } from "@/components/personnel/training-status-card";
import { PERSONNEL_DISCLAIMER, TRAINING_STATES, TRAINING_STATE_LABELS } from "@/data/personnel-config";
import { useToday } from "@/hooks/use-today";
import { expiryDetail } from "@/lib/expiration";
import { saveTraining, validateTrainingInput, type TrainingErrors } from "@/lib/personnel/personnel-actions";
import { fullName, trainingStatus } from "@/lib/personnel/personnel-logic";
import { randomId, cn } from "@/lib/utils";
import type { Attachment, Person, PersonTraining, TrainingCategory, TrainingState } from "@/types/personnel";

/** Fenêtre d'une rubrique : état, échéance (seule date saisie), justificatifs et commentaire. */
export function TrainingDetailsModal({
  target,
  training,
  attachments,
  onOpenChange,
}: {
  target: { person: Person; category: TrainingCategory } | null;
  training: PersonTraining | undefined;
  /** Métadonnées de tous les justificatifs (recherche par identifiant). */
  attachments: Map<string, Attachment>;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      {target ? (
        <DialogContent
          size="lg"
          title={target.category.label}
          description={`${fullName(target.person)} · ${target.person.company} · ${siteNameOf(target.person.siteId)}`}
        >
          <TrainingForm
            key={`${target.person.id}-${target.category.id}`}
            person={target.person}
            category={target.category}
            training={training}
            attachments={attachments}
            onDone={() => onOpenChange(false)}
          />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function TrainingForm({
  person,
  category,
  training,
  attachments,
  onDone,
}: {
  person: Person;
  category: TrainingCategory;
  training: PersonTraining | undefined;
  attachments: Map<string, Attachment>;
  onDone: () => void;
}) {
  const today = useToday();
  const [state, setState] = useState<TrainingState>(training?.state ?? "a_renseigner");
  const [expirationDate, setExpirationDate] = useState(training?.expirationDate ?? "");
  const [notes, setNotes] = useState(training?.notes ?? "");
  const [items, setItems] = useState<AttachmentItem[]>(() =>
    (training?.attachmentIds ?? []).map((id) => ({
      kind: "stored" as const,
      // Métadonnées absentes (données modifiées à la main) : on garde l'identifiant.
      attachment: attachments.get(id) ?? { id, fileName: "Justificatif", mimeType: "", size: 0, createdAt: "" },
    })),
  );
  const [errors, setErrors] = useState<TrainingErrors>({});
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => ({ state, expirationDate: state === "avec_echeance" ? expirationDate || null : null }), [state, expirationDate]);
  const status = trainingStatus(preview, today);
  const newFiles = items.flatMap((i) => (i.kind === "new" ? [i.file] : []));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const input = {
      state,
      expirationDate: state === "avec_echeance" ? expirationDate : "",
      notes,
      keptAttachmentIds: items.flatMap((i) => (i.kind === "stored" ? [i.attachment.id] : [])),
      newFiles,
    };
    const found = validateTrainingInput(input);
    setErrors(found);
    if (found.expirationDate || found.files) {
      toast.error("Veuillez corriger les champs signalés.");
      return;
    }
    setSaving(true);
    try {
      await saveTraining(person.id, category.id, input);
      toast.success("Rubrique enregistrée", { description: `${category.label} · ${fullName(person)}` });
      onDone();
    } catch (error) {
      toast.error("Enregistrement impossible", {
        description: error instanceof Error ? error.message : "Le stockage du navigateur a refusé l'enregistrement.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        <dl className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface-subtle p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-muted">Rubrique</dt>
            <dd className="font-semibold">
              {category.displayOrder}. {category.label}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Personne</dt>
            <dd className="font-semibold">
              {fullName(person)} <span className="font-mono text-xs font-normal text-ink-muted">· {person.cin}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Entreprise</dt>
            <dd>{person.company}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Chantier</dt>
            <dd><SiteName id={person.siteId} /></dd>
          </div>
        </dl>

        <div
          role="status"
          aria-live="polite"
          data-testid="training-computed-status"
          className={cn("flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3 text-sm font-semibold", TONE_STYLES[status.tone].card)}
        >
          <span className="inline-flex items-center gap-2">
            <span className={cn("size-2.5 rounded-full", TONE_STYLES[status.tone].dot)} aria-hidden />
            Statut calculé : {status.label}
          </span>
          <span className="text-xs font-normal">
            {state === "avec_echeance" ? (expiryDetail(preview.expirationDate, status.daysRemaining) ?? "Échéance à indiquer") : TRAINING_STATE_LABELS[state]}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="État de la formation" htmlFor="tr-state" required>
            <NativeSelect
              id="tr-state"
              value={state}
              onChange={(e) => {
                setState(e.target.value as TrainingState);
                setErrors((x) => ({ ...x, expirationDate: undefined }));
              }}
            >
              {TRAINING_STATES.map((s) => (
                <option key={s} value={s}>
                  {TRAINING_STATE_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {state === "avec_echeance" ? (
            <Field label="Date d'échéance" htmlFor="tr-expiry" required error={errors.expirationDate} hint="Seule date à saisir pour cette rubrique.">
              <Input
                id="tr-expiry"
                type="date"
                value={expirationDate}
                onChange={(e) => {
                  setExpirationDate(e.target.value);
                  setErrors((x) => ({ ...x, expirationDate: undefined }));
                }}
                aria-invalid={errors.expirationDate ? true : undefined}
              />
            </Field>
          ) : (
            <p className="self-end rounded-lg bg-surface-muted px-4 py-3 text-xs text-ink-muted">
              {state === "ok_sans_echeance"
                ? "Formation valable sans date d'échéance."
                : state === "manquant"
                  ? "Formation requise mais justificatif ou session manquant : affichée en rouge."
                  : state === "non_concerne"
                    ? "Rubrique non applicable à cette personne : affichée en gris."
                    : "Rubrique pas encore renseignée : affichée en gris."}
            </p>
          )}
        </div>

        <AttachmentManager
          items={items}
          error={errors.files}
          onError={(files) => setErrors((x) => ({ ...x, files }))}
          onAdd={(files) => setItems((list) => [...list, ...files.map((file) => ({ kind: "new" as const, key: `new-${randomId()}`, file }))])}
          onRemove={(item) =>
            setItems((list) =>
              list.filter((i) => (item.kind === "stored" ? !(i.kind === "stored" && i.attachment.id === item.attachment.id) : !(i.kind === "new" && i.key === item.key))),
            )
          }
        />

        <Field label="Commentaire" htmlFor="tr-notes" hint="Facultatif.">
          <Textarea id="tr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-20" maxLength={600} placeholder="Organisme, session prévue, remarque…" />
        </Field>

        <div>
          <p className="mb-2 text-xs font-semibold text-ink-muted">Aperçu dans la matrice</p>
          <TrainingStatusCard training={preview} attachmentCount={items.length} today={today} className="max-w-[200px]" />
        </div>

        <p className="flex gap-2 text-xs leading-relaxed text-ink-muted">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
          {PERSONNEL_DISCLAIMER}
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone} disabled={saving}>
          Annuler
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          Enregistrer
        </Button>
      </DialogFooter>
    </form>
  );
}
