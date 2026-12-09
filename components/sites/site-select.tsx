"use client";

import type { ComponentProps } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { useSites } from "@/hooks/use-sites";
import { assignableSiteOptions, filterSiteOptions } from "@/lib/sites/site-logic";
import type { SiteId } from "@/types/site";

type Props = Omit<ComponentProps<"select">, "value" | "onChange" | "children"> & {
  value: SiteId | "";
  onChange: (value: SiteId | "") => void;
  /**
   * « assign » : nouveaux enregistrements (chantiers actifs ; `current` reste proposé pour un
   * enregistrement existant). « filter » : tous les chantiers, archivés compris (historique).
   */
  mode: "assign" | "filter";
  current?: SiteId | null;
  allLabel?: string;
  wrapperClassName?: string;
};

/** Liste des chantiers issue de l'annuaire central (mise à jour en direct). */
export function SiteSelect({ value, onChange, mode, current, allLabel = "Tous les chantiers", ...rest }: Props) {
  const { ready, items } = useSites();
  const options = mode === "assign" ? assignableSiteOptions(items, current ?? (value || null)) : filterSiteOptions(items);
  return (
    <NativeSelect value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
      {mode === "filter" ? <option value="">{allLabel}</option> : null}
      {mode === "assign" && !value ? <option value="">{ready ? (options.length ? "Sélectionner un chantier" : "Aucun chantier actif") : "Chargement…"}</option> : null}
      {mode === "filter" && value && !options.some((o) => o.id === value) ? <option value={value}>{ready ? `Chantier inconnu (${value})` : "…"}</option> : null}
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </NativeSelect>
  );
}
