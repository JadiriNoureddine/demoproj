"use client";

import { SiteName } from "@/components/sites/site-name";
import { useRef, useState } from "react";
import { Download, Eye, FileText, LoaderCircle, Paperclip, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { TONE_STYLES } from "@/components/equipment/document-status-card";
import { ATTACHMENT_ACCEPTED_TYPES, DOCUMENT_STATE_LABELS, DOCUMENT_TYPE_LABELS } from "@/data/equipment-config";
import { useToday } from "@/hooks/use-today";
import { documentStatus, documentStatusDetail } from "@/lib/equipment/documents";
import { saveDocument, type AttachmentValue } from "@/lib/equipment/equipment-actions";
import { getStoredFile, validateAttachmentFile } from "@/lib/image-db";
import { cn } from "@/lib/utils";
import type { DocumentState, DocumentType, Equipment, EquipmentDocument } from "@/types/equipment";

type Applicability = "a_renseigner" | "applicable" | "non_applicable";
type Availability = "disponible" | "manquant";

function toState(applicability: Applicability, availability: Availability, noExpiry: boolean): DocumentState {
  if (applicability === "a_renseigner") return "a_renseigner";
  if (applicability === "non_applicable") return "non_applicable";
  if (availability === "manquant") return "manquant";
  return noExpiry ? "sans_echeance" : "avec_echeance";
}

export function EquipmentDocumentDialog({
  target,
  documents,
  onOpenChange,
}: {
  target: { equipment: Equipment; type: DocumentType } | null;
  documents: EquipmentDocument[];
  onOpenChange: (open: boolean) => void;
}) {
  const doc = target
    ? documents.find((d) => d.equipmentId === target.equipment.id && d.documentType === target.type)
    : undefined;
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      {target ? (
        <DialogContent
          size="md"
          title={`${DOCUMENT_TYPE_LABELS[target.type]} — ${target.equipment.reference}`}
          description="Consultez ou complétez le document et son échéance."
        >
          <DocumentForm
            key={`${target.equipment.id}-${target.type}`}
            equipment={target.equipment}
            type={target.type}
            document={doc}
            onDone={() => onOpenChange(false)}
          />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

async function openStoredFile(id: string, download?: string) {
  const file = await getStoredFile(id);
  if (!file) {
    toast.error("Pièce jointe introuvable dans le stockage local.");
    return;
  }
  openBlob(file.blob, download ? file.name || download : undefined);
}

function openBlob(blob: Blob, downloadName?: string) {
  const url = URL.createObjectURL(blob);
  if (downloadName) {
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } else {
    window.open(url, "_blank", "noopener");
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function DocumentForm({
  equipment,
  type,
  document: doc,
  onDone,
}: {
  equipment: Equipment;
  type: DocumentType;
  document: EquipmentDocument | undefined;
  onDone: () => void;
}) {
  const today = useToday();
  const state = doc?.state ?? "a_renseigner";
  const [applicability, setApplicability] = useState<Applicability>(
    state === "a_renseigner" ? "a_renseigner" : state === "non_applicable" ? "non_applicable" : "applicable",
  );
  const [availability, setAvailability] = useState<Availability>(state === "manquant" ? "manquant" : "disponible");
  const [noExpiry, setNoExpiry] = useState(state === "sans_echeance");
  const [reference, setReference] = useState(doc?.reference ?? "");
  const [issueDate, setIssueDate] = useState(doc?.issueDate ?? "");
  const [expirationDate, setExpirationDate] = useState(doc?.expirationDate ?? "");
  const [notes, setNotes] = useState(doc?.notes ?? "");
  const [attachment, setAttachment] = useState<AttachmentValue>(
    doc?.attachmentId
      ? { kind: "existing", id: doc.attachmentId, name: doc.attachmentName ?? "Pièce jointe", type: doc.attachmentType ?? "" }
      : { kind: "none" },
  );
  const [errors, setErrors] = useState<{ expirationDate?: string; issueDate?: string; attachment?: string }>({});
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const nextState = toState(applicability, availability, noExpiry);
  const present = nextState === "avec_echeance" || nextState === "sans_echeance";
  const preview: EquipmentDocument = {
    id: "preview",
    equipmentId: equipment.id,
    documentType: type,
    state: nextState,
    reference,
    issueDate: issueDate || null,
    expirationDate: nextState === "avec_echeance" ? expirationDate || null : null,
    attachmentId: null,
    attachmentName: null,
    attachmentType: null,
    notes,
    updatedAt: "",
  };
  const status = documentStatus(preview, today);
  const detail = documentStatusDetail(preview, status);

  function pickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const message = validateAttachmentFile(file);
    if (message) {
      setErrors((e) => ({ ...e, attachment: message }));
      return;
    }
    setErrors((e) => ({ ...e, attachment: undefined }));
    setAttachment({ kind: "new", file });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const e: typeof errors = {};
    if (nextState === "avec_echeance" && !expirationDate) {
      e.expirationDate = "Indiquez la date d'expiration ou cochez « Sans échéance ».";
    }
    if (present && issueDate && expirationDate && nextState === "avec_echeance" && expirationDate < issueDate) {
      e.expirationDate = "La date d'expiration doit être postérieure à la date d'émission.";
    }
    if (present && issueDate && today && issueDate > today) e.issueDate = "La date d'émission ne peut pas être dans le futur.";
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error("Veuillez corriger les champs signalés.");
      return;
    }
    setSaving(true);
    try {
      await saveDocument(
        equipment.id,
        type,
        { state: nextState, reference, issueDate, expirationDate, notes, attachment: present ? attachment : { kind: "none" } },
        doc,
      );
      toast.success("Document enregistré", { description: `${DOCUMENT_TYPE_LABELS[type]} · ${equipment.reference}` });
      onDone();
    } catch (error) {
      toast.error("Enregistrement impossible", { description: error instanceof Error ? error.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface-subtle p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-ink-muted">Type de document</p>
            <p className="font-semibold">{DOCUMENT_TYPE_LABELS[type]}</p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Matériel</p>
            <p className="font-semibold">
              {equipment.name} · {equipment.reference}
            </p>
            <p className="text-xs text-ink-muted">
              {equipment.type} · {equipment.company} · <SiteName id={equipment.site} />
            </p>
          </div>
        </div>

        <div className={cn("flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm font-semibold", TONE_STYLES[status.tone].card)}>
          <span className="inline-flex items-center gap-2">
            <span className={cn("size-2.5 rounded-full", TONE_STYLES[status.tone].dot)} aria-hidden />
            Statut calculé : {status.label}
          </span>
          <span className="text-xs font-normal">{detail ?? DOCUMENT_STATE_LABELS[nextState]}</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Applicabilité" htmlFor="doc-applicability">
            <NativeSelect id="doc-applicability" value={applicability} onChange={(e) => setApplicability(e.target.value as Applicability)}>
              <option value="a_renseigner">À renseigner</option>
              <option value="applicable">Applicable</option>
              <option value="non_applicable">Non applicable</option>
            </NativeSelect>
          </Field>
          {applicability === "applicable" ? (
            <Field label="Disponibilité" htmlFor="doc-availability">
              <NativeSelect id="doc-availability" value={availability} onChange={(e) => setAvailability(e.target.value as Availability)}>
                <option value="disponible">Document disponible</option>
                <option value="manquant">Manquant</option>
              </NativeSelect>
            </Field>
          ) : null}
        </div>

        {present ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Référence du document" htmlFor="doc-ref" className="sm:col-span-2">
                <Input id="doc-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ex. numéro de police, de certificat…" maxLength={60} />
              </Field>
              <Field label="Date d'émission" htmlFor="doc-issue" error={errors.issueDate}>
                <Input id="doc-issue" type="date" value={issueDate} max={today || undefined} onChange={(e) => setIssueDate(e.target.value)} aria-invalid={errors.issueDate ? true : undefined} />
              </Field>
              <Field label="Date d'expiration" htmlFor="doc-exp" required={!noExpiry} error={errors.expirationDate}>
                <Input
                  id="doc-exp"
                  type="date"
                  value={noExpiry ? "" : expirationDate}
                  disabled={noExpiry}
                  min={issueDate || undefined}
                  onChange={(e) => setExpirationDate(e.target.value)}
                  aria-invalid={errors.expirationDate ? true : undefined}
                />
              </Field>
            </div>
            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
              <input type="checkbox" checked={noExpiry} onChange={(e) => setNoExpiry(e.target.checked)} className="size-4 accent-brand-teal" />
              Sans échéance (document sans date d&apos;expiration)
            </label>

            <Field label="Pièce jointe" htmlFor="doc-file" error={errors.attachment} hint="PDF, JPEG, PNG ou WebP · 8 Mo maximum">
              <input ref={fileRef} id="doc-file" type="file" accept={ATTACHMENT_ACCEPTED_TYPES.join(",")} className="sr-only" tabIndex={-1} onChange={pickFile} />
              {attachment.kind === "none" ? (
                <Button variant="secondary" onClick={() => fileRef.current?.click()} className="w-full sm:w-auto">
                  <Upload /> Joindre un fichier
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2.5">
                  {(attachment.kind === "new" ? attachment.file.type : attachment.type) === "application/pdf" ? (
                    <FileText className="size-4 text-danger" />
                  ) : (
                    <Paperclip className="size-4 text-ink-muted" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {attachment.kind === "new" ? attachment.file.name : attachment.name}
                    {attachment.kind === "new" ? <span className="ml-2 text-xs font-normal text-ink-muted">(non enregistré)</span> : null}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => (attachment.kind === "new" ? openBlob(attachment.file) : openStoredFile(attachment.id))}
                    >
                      <Eye /> Consulter
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        attachment.kind === "new" ? openBlob(attachment.file, attachment.file.name) : openStoredFile(attachment.id, attachment.name)
                      }
                    >
                      <Download /> Télécharger
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                      <RefreshCw /> Remplacer
                    </Button>
                    <Button size="sm" variant="destructive-outline" onClick={() => setAttachment({ kind: "none" })}>
                      <Trash2 /> Retirer
                    </Button>
                  </div>
                </div>
              )}
            </Field>
          </>
        ) : (
          <p className="rounded-lg bg-surface-muted px-4 py-3 text-xs text-ink-muted">
            {nextState === "manquant"
              ? "Document applicable mais manquant : il apparaît en rouge dans le planning."
              : nextState === "non_applicable"
                ? "Document non applicable à ce matériel : il apparaît en gris dans le planning."
                : "Précisez si le document est applicable à ce matériel."}
            {doc?.attachmentId ? " La pièce jointe existante sera retirée à l'enregistrement." : null}
          </p>
        )}

        <Field label="Notes" htmlFor="doc-notes">
          <Textarea id="doc-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-20" maxLength={600} placeholder="Organisme, remarques, prochaines démarches…" />
        </Field>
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
