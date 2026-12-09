"use client";

import { ArrowRight } from "lucide-react";
import { ReportSectionSelector } from "@/components/reports/report-section-selector";
import { SiteSelect } from "@/components/sites/site-select";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { REPORT_TYPE_LABELS, REPORT_TYPE_ORDER } from "@/data/report-config";
import type { ReportConfigErrors } from "@/lib/reports/report-config";
import type { ReportConfiguration, ReportSectionId, ReportType } from "@/types/report";

export function ReportConfigurationForm({
  config,
  errors,
  disabled,
  onTypeChange,
  onChange,
  onToggleSection,
  onSubmit,
}: {
  config: ReportConfiguration;
  errors: ReportConfigErrors;
  disabled: boolean;
  onTypeChange: (type: ReportType) => void;
  onChange: (patch: Partial<ReportConfiguration>) => void;
  onToggleSection: (section: ReportSectionId, checked: boolean) => void;
  onSubmit: () => void;
}) {
  return (
    <section aria-labelledby="report-config-title" className="rounded-[14px] border border-[#e5eaed] bg-white p-4 shadow-card sm:p-6">
      <h2 id="report-config-title" className="text-[19px] font-bold">
        Configurer un rapport
      </h2>
      <form
        className="mt-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Type de rapport" htmlFor="rp-type">
            <NativeSelect id="rp-type" value={config.reportType} onChange={(e) => onTypeChange(e.target.value as ReportType)}>
              {REPORT_TYPE_ORDER.map((t) => (
                <option key={t} value={t}>
                  {REPORT_TYPE_LABELS[t]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Chantier" htmlFor="rp-site" hint="Chantiers archivés disponibles pour l'historique.">
            <SiteSelect id="rp-site" mode="filter" allLabel="Tous les chantiers" value={config.siteId ?? ""} onChange={(v) => onChange({ siteId: v || null })} />
          </Field>
          <Field label="Date de début" htmlFor="rp-start" required error={errors.period}>
            <Input
              id="rp-start"
              type="date"
              value={config.startDate}
              max={config.endDate || undefined}
              aria-invalid={errors.period ? true : undefined}
              onChange={(e) => onChange({ startDate: e.target.value })}
            />
          </Field>
          <Field label="Date de fin" htmlFor="rp-end" required>
            <Input
              id="rp-end"
              type="date"
              value={config.endDate}
              min={config.startDate || undefined}
              aria-invalid={errors.period ? true : undefined}
              onChange={(e) => onChange({ endDate: e.target.value })}
            />
          </Field>
          <Field label="Titre personnalisé" htmlFor="rp-title" className="sm:col-span-2" error={errors.title}>
            <Input id="rp-title" value={config.title} maxLength={160} placeholder={REPORT_TYPE_LABELS[config.reportType]} onChange={(e) => onChange({ title: e.target.value })} />
          </Field>
          <Field label="Préparé par" htmlFor="rp-author" required error={errors.preparedBy}>
            <Input
              id="rp-author"
              value={config.preparedBy}
              maxLength={120}
              aria-invalid={errors.preparedBy ? true : undefined}
              onChange={(e) => onChange({ preparedBy: e.target.value })}
            />
          </Field>
        </div>
        <hr className="my-6 border-line-soft" />
        <ReportSectionSelector config={config} onToggle={onToggleSection} error={errors.sections} />
        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={disabled} className="w-full sm:w-auto">
            Générer le rapport <ArrowRight aria-hidden />
          </Button>
        </div>
      </form>
    </section>
  );
}
