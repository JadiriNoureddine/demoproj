import { COMPATIBLE_SECTIONS, NON_SUBSTANTIVE_SECTIONS, REPORT_SECTION_LABELS } from "@/data/report-config";
import type { ReportConfiguration, ReportSectionId } from "@/types/report";

/** Cases à cocher des sections compatibles avec le type choisi (les autres ne sont pas proposées). */
export function ReportSectionSelector({
  config,
  onToggle,
  error,
}: {
  config: ReportConfiguration;
  onToggle: (section: ReportSectionId, checked: boolean) => void;
  error?: string;
}) {
  return (
    <fieldset aria-describedby={error ? "report-sections-error" : undefined}>
      <legend className="text-base font-bold">Contenu à inclure</legend>
      <p className="mt-1 text-sm text-ink-muted">Personnalisez les sections du document. Seules les sections compatibles avec ce type de rapport sont proposées.</p>
      <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {COMPATIBLE_SECTIONS[config.reportType].map((s) => (
          <label key={s} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              className="size-4 accent-[#087d7d]"
              checked={config.selectedSections.includes(s)}
              onChange={(e) => onToggle(s, e.target.checked)}
            />
            <span>
              {REPORT_SECTION_LABELS[s]}
              {NON_SUBSTANTIVE_SECTIONS.includes(s) ? <span className="ml-1 text-xs text-ink-muted">(facultatif)</span> : null}
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p id="report-sections-error" role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
