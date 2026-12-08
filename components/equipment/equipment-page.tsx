"use client";

import { useMemo, useState } from "react";
import { FlaskConical, Info, PackageOpen, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { DocumentLegend } from "@/components/equipment/document-status-card";
import { DocumentsOverviewDialog } from "@/components/equipment/documents-overview-dialog";
import { EquipmentDocumentDialog } from "@/components/equipment/equipment-document-dialog";
import { EquipmentFormDialog } from "@/components/equipment/equipment-form-dialog";
import { EquipmentTable } from "@/components/equipment/equipment-table";
import { InspectionDetailsDialog } from "@/components/equipment/inspection-details-dialog";
import { InspectionFormDialog } from "@/components/equipment/inspection-form-dialog";
import { InspectionHistory } from "@/components/equipment/inspection-history";
import { LinkedObservationsDialog } from "@/components/equipment/linked-observations-dialog";
import { SITES } from "@/data/config";
import { useEquipment, useEquipmentDocuments, useInspections } from "@/hooks/use-equipment-data";
import { useObservations } from "@/hooks/use-observations";
import { useToday } from "@/hooks/use-today";
import { DOCUMENT_TONE_LABELS, equipmentMatchesDocumentFilter } from "@/lib/equipment/documents";
import { deleteEquipment, hasHistory, setArchived } from "@/lib/equipment/equipment-actions";
import { openLinkedObservations } from "@/lib/equipment/inspection-logic";
import { cn, pluralize } from "@/lib/utils";
import type { DocumentTone, DocumentType, Equipment } from "@/types/equipment";
import type { Site } from "@/types/observation";

type Tab = "planning" | "history";

export function EquipmentPage() {
  const today = useToday();
  const equipmentSnap = useEquipment();
  const documentsSnap = useEquipmentDocuments();
  const inspectionsSnap = useInspections();
  const { observations, persistent } = useObservations();
  const ready = equipmentSnap.ready && documentsSnap.ready && inspectionsSnap.ready;
  const equipment = equipmentSnap.items;
  const documents = documentsSnap.items;
  const inspections = inspectionsSnap.items;

  const [tab, setTab] = useState<Tab>("planning");
  const [site, setSite] = useState<Site | "">("");
  const [docFilter, setDocFilter] = useState<DocumentTone | "">("");
  const [showArchived, setShowArchived] = useState(false);

  const [form, setForm] = useState<{ equipment: Equipment | null } | null>(null);
  const [docTarget, setDocTarget] = useState<{ equipmentId: string; type: DocumentType } | null>(null);
  const [overviewId, setOverviewId] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [anomaliesId, setAnomaliesId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Equipment | null>(null);
  const [inspectionId, setInspectionId] = useState<string | null>(null);

  const byId = (id: string | null) => (id ? (equipment.find((e) => e.id === id) ?? null) : null);

  const openAnomalies = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of equipment) map.set(e.id, openLinkedObservations(observations, e.id).length);
    return map;
  }, [equipment, observations]);

  const rows = useMemo(
    () =>
      equipment
        .filter(
          (e) =>
            (showArchived || !e.archived) &&
            (!site || e.site === site) &&
            equipmentMatchesDocumentFilter(e, documents, docFilter, today),
        )
        // Ordre d'enregistrement conservé ; les matériels archivés en fin de liste.
        .sort((a, b) => Number(a.archived) - Number(b.archived)),
    [equipment, documents, site, docFilter, today, showArchived],
  );
  const archivedCount = equipment.filter((e) => e.archived).length;

  const docEquipment = docTarget ? byId(docTarget.equipmentId) : null;
  const deletingHasHistory = deleting ? hasHistory(deleting.id) : false;

  async function confirmDelete() {
    if (!deleting) return;
    try {
      if (hasHistory(deleting.id)) {
        setArchived(deleting, true);
        toast.success("Matériel archivé", { description: "Son historique d'inspections et ses observations sont conservés." });
      } else {
        await deleteEquipment(deleting);
        toast.success("Matériel supprimé", { description: `${deleting.reference} · ${deleting.name}` });
      }
    } catch (error) {
      toast.error("Opération impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-[34px]">Équipements et inspections</h1>
      <p className="mt-1.5 text-ink-muted">Planifier les contrôles, détecter les anomalies, suivre les corrections.</p>

      {ready && !persistent ? (
        <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Le stockage local de ce navigateur est indisponible : les modifications ne seront pas conservées après le rechargement.
        </p>
      ) : null}

      <div className="mt-7 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:min-w-[420px]">
          <Field label="Chantier" htmlFor="eq-site-filter">
            <NativeSelect id="eq-site-filter" value={site} onChange={(e) => setSite(e.target.value as Site | "")}>
              <option value="">Tous mes chantiers</option>
              {SITES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Documents" htmlFor="eq-doc-filter">
            <NativeSelect
              id="eq-doc-filter"
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value as DocumentTone | "")}
              disabled={tab !== "planning"}
              title={tab !== "planning" ? "Filtre disponible dans l'onglet Planning et matériels" : undefined}
            >
              <option value="">Tous les documents</option>
              {(Object.keys(DOCUMENT_TONE_LABELS) as DocumentTone[]).map((tone) => (
                <option key={tone} value={tone}>
                  {DOCUMENT_TONE_LABELS[tone]}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <div role="tablist" aria-label="Vues du module" className="grid grid-cols-2 rounded-[9px] bg-[#e9efef] p-1">
          {(
            [
              ["planning", "Planning et matériels"],
              ["history", "Inspections réalisées"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "min-h-11 rounded-md px-4 py-2 text-sm transition-all",
                tab === value ? "bg-white font-bold text-[#225d50] shadow-sm" : "text-[#67797a] hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Button size="lg" onClick={() => setForm({ equipment: null })} className="w-full lg:w-auto">
          <Plus className="size-5" /> Ajouter matériel / zone
        </Button>
      </div>

      <div className="mt-5 flex gap-3.5 rounded-[10px] border border-[#e0e9ea] bg-[#e8f1f2] px-5 py-4 text-sm leading-relaxed text-[#566b6f]">
        <Info className="mt-0.5 size-5 shrink-0 text-brand-teal" />
        Inspections internes réservées aux responsables. Les fréquences sont ajustables selon les risques. Elles ne remplacent
        pas les contrôles avant utilisation ni les vérifications techniques et réglementaires.
      </div>

      <section className="mt-6 overflow-hidden rounded-[15px] border border-[#e8ecee] bg-white shadow-card" aria-live="polite">
        {!ready ? (
          <div className="space-y-2 p-5" aria-hidden>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-lg bg-surface-muted" />
            ))}
          </div>
        ) : tab === "planning" ? (
          <>
            <div className="space-y-3 p-5 pb-4">
              <DocumentLegend />
              <p className="text-[13px] text-ink-muted">
                Cliquez sur une case pour consulter ou compléter les documents. Faites défiler le tableau horizontalement pour
                voir toutes les colonnes.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <p>
                  <strong>{pluralize(rows.length, "matériel / zone", "matériels / zones")}</strong>
                </p>
                {archivedCount ? (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-ink-muted">
                    <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="size-4 accent-brand-teal" />
                    Afficher les archivés ({archivedCount})
                  </label>
                ) : null}
              </div>
            </div>
            {rows.length ? (
              <EquipmentTable
                equipment={rows}
                documents={documents}
                openAnomalies={openAnomalies}
                today={today}
                actions={{
                  onDocuments: (e) => setOverviewId(e.id),
                  onDocument: (e, type) => setDocTarget({ equipmentId: e.id, type }),
                  onEdit: (e) => setForm({ equipment: e }),
                  onDelete: setDeleting,
                  onRestore: (e) => {
                    try {
                      setArchived(e, false);
                      toast.success("Matériel restauré", { description: e.reference });
                    } catch (error) {
                      toast.error("Restauration impossible", { description: error instanceof Error ? error.message : undefined });
                    }
                  },
                  onInspect: (e) => setInspectId(e.id),
                  onAnomalies: (e) => setAnomaliesId(e.id),
                }}
              />
            ) : (
              <div className="flex flex-col items-center border-t border-line-soft px-6 py-14 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
                  <PackageOpen className="size-6" />
                </span>
                <p className="mt-4 font-bold">{equipment.length ? "Aucun matériel ne correspond aux filtres" : "Aucun matériel enregistré"}</p>
                <div className="mt-4">
                  {equipment.length ? (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSite("");
                        setDocFilter("");
                      }}
                    >
                      Réinitialiser les filtres
                    </Button>
                  ) : (
                    <Button onClick={() => setForm({ equipment: null })}>
                      <Plus /> Ajouter matériel / zone
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <InspectionHistory
            inspections={inspections}
            equipment={equipment}
            observations={observations}
            site={site}
            onOpen={(i) => setInspectionId(i.id)}
          />
        )}
      </section>

      <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-ink-muted">
        <FlaskConical className="size-3.5" /> Version de démonstration · Données fictives · Checklist non réglementaire
      </p>

      <EquipmentFormDialog
        open={!!form}
        onOpenChange={(open) => !open && setForm(null)}
        equipment={form?.equipment ?? null}
        defaultSite={site}
      />
      <DocumentsOverviewDialog
        equipment={byId(overviewId)}
        documents={documents}
        today={today}
        onOpenChange={(open) => !open && setOverviewId(null)}
        onOpenDocument={(e, type) => {
          setOverviewId(null);
          setDocTarget({ equipmentId: e.id, type });
        }}
      />
      <EquipmentDocumentDialog
        target={docEquipment && docTarget ? { equipment: docEquipment, type: docTarget.type } : null}
        documents={documents}
        onOpenChange={(open) => !open && setDocTarget(null)}
      />
      <InspectionFormDialog equipment={byId(inspectId)} onOpenChange={(open) => !open && setInspectId(null)} />
      <LinkedObservationsDialog equipment={byId(anomaliesId)} observations={observations} onOpenChange={(open) => !open && setAnomaliesId(null)} />
      <InspectionDetailsDialog
        inspection={inspectionId ? (inspections.find((i) => i.id === inspectionId) ?? null) : null}
        observations={observations}
        onOpenChange={(open) => !open && setInspectionId(null)}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        tone={deletingHasHistory ? "default" : "destructive"}
        title={deletingHasHistory ? "Archiver ce matériel ?" : "Supprimer ce matériel ?"}
        description={
          deleting ? (
            deletingHasHistory ? (
              <>
                <strong>{deleting.reference} — {deleting.name}</strong> possède un historique d&apos;inspections ou des observations
                liées. Il sera archivé (retiré du planning) afin de préserver cet historique. Vous pourrez le restaurer.
              </>
            ) : (
              <>
                <strong>{deleting.reference} — {deleting.name}</strong> et ses documents seront définitivement supprimés de ce
                navigateur.
              </>
            )
          ) : null
        }
        confirmLabel={deletingHasHistory ? "Archiver" : "Supprimer définitivement"}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
