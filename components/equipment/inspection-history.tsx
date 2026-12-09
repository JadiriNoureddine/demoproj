"use client";

import { SiteName } from "@/components/sites/site-name";
import { useMemo, useState } from "react";
import { ChevronRight, ClipboardList, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { formatDate } from "@/lib/dates";
import { countResults, openAnomaliesForInspection } from "@/lib/equipment/inspection-logic";
import { pluralize, cn } from "@/lib/utils";
import type { Equipment, Inspection } from "@/types/equipment";
import type { Observation, Site } from "@/types/observation";

/** Onglet « Inspections réalisées » : historique filtrable. */
export function InspectionHistory({
  inspections,
  equipment,
  observations,
  site,
  onOpen,
}: {
  inspections: Inspection[];
  equipment: Equipment[];
  observations: Observation[];
  site: Site | "";
  onOpen: (inspection: Inspection) => void;
}) {
  const [equipmentId, setEquipmentId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = useMemo(
    () =>
      inspections
        .filter(
          (i) =>
            (!site || i.equipment.site === site) &&
            (!equipmentId || i.equipmentId === equipmentId) &&
            (!from || i.inspectionDate >= from) &&
            (!to || i.inspectionDate <= to),
        )
        .sort((a, b) => (a.inspectionDate === b.inspectionDate ? b.id.localeCompare(a.id) : b.inspectionDate.localeCompare(a.inspectionDate))),
    [inspections, site, equipmentId, from, to],
  );

  // Matériels présents dans l'historique (y compris archivés), pour le filtre.
  const options = useMemo(() => {
    const ids = new Set(inspections.map((i) => i.equipmentId));
    return [...ids].map((id) => {
      const e = equipment.find((x) => x.id === id);
      const snap = inspections.find((i) => i.equipmentId === id)!.equipment;
      return { id, label: `${e?.reference ?? snap.reference} — ${e?.name ?? snap.name}` };
    });
  }, [inspections, equipment]);

  const filtering = !!(equipmentId || from || to);

  return (
    <div>
      <div className="grid grid-cols-2 items-end gap-3 border-b border-line-soft p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_170px_170px_auto]">
        <Field label="Équipement" htmlFor="h-eq" className="col-span-2 md:col-span-1">
          <NativeSelect id="h-eq" value={equipmentId} onChange={(e) => setEquipmentId(e.target.value)}>
            <option value="">Tous les équipements</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Du" htmlFor="h-from">
          <Input id="h-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Au" htmlFor="h-to">
          <Input id="h-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Button
          variant="secondary"
          className="col-span-2 md:col-span-1"
          disabled={!filtering}
          onClick={() => {
            setEquipmentId("");
            setFrom("");
            setTo("");
          }}
        >
          <RotateCcw /> Réinitialiser
        </Button>
      </div>
      <p className="px-5 pt-4 text-[13px] text-ink-muted" aria-live="polite">
        <strong className="text-ink">{pluralize(rows.length, "inspection", "inspections")}</strong>
        {site ? <> · <SiteName id={site} /></> : null}
      </p>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
            <ClipboardList className="size-6" />
          </span>
          <p className="mt-4 font-bold">Aucune inspection {inspections.length ? "ne correspond aux filtres" : "enregistrée"}</p>
          <p className="mt-1 max-w-sm text-sm text-ink-muted">
            Les inspections enregistrées depuis l&apos;onglet « Planning et matériels » apparaissent ici.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto p-4 pt-3 sm:p-5 sm:pt-3">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-surface-subtle text-xs font-semibold text-ink-muted">
                {[
                  "Référence de l'inspection",
                  "Équipement",
                  "Chantier",
                  "Date d'inspection",
                  "Responsable",
                  "Conformes",
                  "Non conformes",
                  "Non applicables",
                  "Anomalies ouvertes",
                ].map((h) => (
                  <th key={h} scope="col" className="px-3 py-3">
                    {h}
                  </th>
                ))}
                <th scope="col" className="px-3 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const c = countResults(i);
                const open = openAnomaliesForInspection(i, observations);
                return (
                  <tr
                    key={i.id}
                    tabIndex={0}
                    onClick={() => onOpen(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpen(i);
                      }
                    }}
                    className="cursor-pointer border-t border-line-soft outline-none hover:bg-[#f6faf9] focus-visible:bg-[#f6faf9]"
                  >
                    <td className="px-3 py-3.5 font-mono text-[13px] font-semibold">{i.id}</td>
                    <td className="px-3 py-3.5">
                      <span className="block font-semibold">{i.equipment.name}</span>
                      <span className="text-xs text-ink-muted">{i.equipment.reference}</span>
                    </td>
                    <td className="px-3 py-3.5"><SiteName id={i.equipment.site} /></td>
                    <td className="px-3 py-3.5">{formatDate(i.inspectionDate)}</td>
                    <td className="px-3 py-3.5">{i.responsible ? i.responsible.split(" — ")[0] : <span className="text-ink-faint">—</span>}</td>
                    <td className="px-3 py-3.5 font-semibold text-status-closed">{c.conforme}</td>
                    <td className={cn("px-3 py-3.5 font-semibold", c.nonConforme ? "text-danger" : "text-ink-faint")}>{c.nonConforme}</td>
                    <td className="px-3 py-3.5 text-ink-muted">{c.nonApplicable}</td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "inline-flex rounded-md px-2 py-0.5 text-xs font-semibold",
                          open ? "bg-status-todo-bg text-status-todo" : "bg-status-closed-bg text-status-closed",
                        )}
                      >
                        {open}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal">
                        Consulter <ChevronRight className="size-4" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
