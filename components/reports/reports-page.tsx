"use client";

import { useMemo, useState } from "react";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { ReportConfigurationForm } from "@/components/reports/report-configuration-form";
import { ReportHistory, useReportHistory } from "@/components/reports/report-history";
import { ReportPreview, type PreviewState } from "@/components/reports/report-preview";
import { ReportTypeCard } from "@/components/reports/report-type-card";
import { REPORT_TYPE_ORDER } from "@/data/report-config";
import { useInspectionOccurrences, useMonthlyReports } from "@/hooks/use-dashboard-data";
import { useEquipment, useEquipmentDocuments, useInspections } from "@/hooks/use-equipment-data";
import { useObservations } from "@/hooks/use-observations";
import { usePersonnel, useTrainings } from "@/hooks/use-personnel";
import { useSites } from "@/hooks/use-sites";
import { useToday } from "@/hooks/use-today";
import { defaultConfiguration, toggleSection, validateConfiguration, withReportType, type ReportConfigErrors } from "@/lib/reports/report-config";
import { makeReportReference } from "@/lib/reports/report-filters";
import { generateReport } from "@/lib/reports/report-generator";
import { getReportHistory, saveReportToHistory } from "@/lib/reports/report-history";
import { randomId } from "@/lib/utils";
import type { ReportConfiguration, ReportDocument, ReportSnapshot, ReportType } from "@/types/report";

export function ReportsPage() {
  const today = useToday();
  const { ready, observations } = useObservations();
  const equipment = useEquipment();
  const documents = useEquipmentDocuments();
  const inspections = useInspections();
  const occurrences = useInspectionOccurrences();
  const people = usePersonnel();
  const trainings = useTrainings();
  const monthly = useMonthlyReports();
  const sites = useSites();
  const history = useReportHistory();

  const [edited, setEdited] = useState<ReportConfiguration | null>(null);
  const [errors, setErrors] = useState<ReportConfigErrors>({});
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [saving, setSaving] = useState(false);

  const loaded = ready && !!today && equipment.ready && documents.ready && inspections.ready && occurrences.ready && people.ready && trainings.ready && monthly.ready && sites.ready;
  const config = edited ?? (today ? defaultConfiguration(today) : null);
  const takenReferences = useMemo(() => new Set(history.items.map((s) => s.reference)), [history.items]);

  function update(fn: (c: ReportConfiguration) => ReportConfiguration) {
    if (!config) return;
    const next = fn(config);
    setEdited(next);
    // Les erreurs affichées sont réévaluées dès que la saisie change.
    if (Object.keys(errors).length) setErrors(validateConfiguration(next));
  }

  const selectType = (t: ReportType) => update((c) => withReportType(c, t));

  function generate() {
    if (!config || !loaded) return;
    const found = validateConfiguration(config);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error("Configuration incomplète", { description: Object.values(found)[0] });
      return;
    }
    const now = new Date();
    const doc = generateReport(
      config,
      {
        observations,
        equipment: equipment.items,
        documents: documents.items,
        inspections: inspections.items,
        occurrences: occurrences.items,
        people: people.items,
        trainings: trainings.items,
        monthlyReports: monthly.items,
        sites: sites.items,
      },
      { id: `rpt-${randomId()}`, reference: makeReportReference(now, takenReferences), generatedAt: now.toISOString(), today },
    );
    setPreview({ kind: "draft", doc });
  }

  async function save(doc: ReportDocument) {
    setSaving(true);
    try {
      const { outcome, missingPhotos } = await saveReportToHistory(doc);
      if (outcome === "duplicate") {
        toast.info("Ce rapport est déjà enregistré", { description: doc.reference });
      } else {
        toast.success("Rapport enregistré dans l'historique", {
          description: missingPhotos ? `${doc.reference} · ${missingPhotos} photo(s) introuvable(s), signalée(s) « Photo non disponible ».` : doc.reference,
        });
      }
      // L'aperçu affiche désormais l'instantané enregistré (exports basés sur l'instantané).
      const snapshot = getReportHistory().items.find((s) => s.id === doc.id);
      if (snapshot) setPreview({ kind: "snapshot", doc: snapshot });
    } catch (error) {
      toast.error("Enregistrement impossible", { description: error instanceof Error ? error.message : "Le rapport n'a pas été enregistré." });
    } finally {
      setSaving(false);
    }
  }

  function openSnapshot(snapshot: ReportSnapshot, options?: { print?: boolean }) {
    setPreview({ kind: "snapshot", doc: snapshot, autoPrint: !!options?.print });
  }

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-[34px]">Rapports</h1>
          <p className="mt-1.5 text-ink-muted">Transformer les données du terrain en décisions.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-line bg-white px-3 py-1 text-xs text-ink-muted sm:self-auto">
          <FlaskConical className="size-3.5" aria-hidden /> Version de démonstration
        </span>
      </div>

      <section aria-labelledby="report-types-title" className="mt-7">
        <h2 id="report-types-title" className="text-[19px] font-bold">
          Choisir un type de rapport
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-[15px] sm:grid-cols-2 xl:grid-cols-3">
          {REPORT_TYPE_ORDER.map((t) => (
            <ReportTypeCard key={t} type={t} selected={config?.reportType === t} onSelect={() => selectType(t)} />
          ))}
        </div>
      </section>

      <div className="mt-6">
        {config ? (
          <ReportConfigurationForm
            config={config}
            errors={errors}
            disabled={!loaded}
            onTypeChange={selectType}
            onChange={(patch) => update((c) => ({ ...c, ...patch }))}
            onToggleSection={(s, checked) => update((c) => toggleSection(c, s, checked))}
            onSubmit={generate}
          />
        ) : (
          <div className="h-[420px] animate-pulse rounded-[14px] border border-line bg-white" aria-label="Chargement" />
        )}
      </div>

      <div className="mt-6">
        <ReportHistory onOpen={openSnapshot} />
      </div>

      <p className="mt-6 flex flex-wrap justify-between gap-2 pb-2 text-xs text-ink-muted">
        <span>HSE · GMC</span>
        <span>Version de démonstration · données fictives · rapports stockés uniquement dans ce navigateur</span>
      </p>

      <ReportPreview state={preview} onClose={() => setPreview(null)} onSave={(d) => void save(d)} saving={saving} />
    </div>
  );
}
