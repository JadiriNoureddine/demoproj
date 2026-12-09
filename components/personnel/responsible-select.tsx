"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { NativeSelect } from "@/components/ui/native-select";
import { RESPONSIBLES } from "@/data/config";
import { usePersonnel } from "@/hooks/use-personnel";
import { comparePeople, isActive, responsibleLabel } from "@/lib/personnel/personnel-logic";
import type { Site } from "@/types/observation";

const PERSON_PREFIX = "person:";

/**
 * Sélecteur de responsable partagé (Observations, actions correctives, inspections).
 * Il conserve les responsables de démonstration existants et ajoute le personnel actif du
 * chantier. Le nom choisi est enregistré tel quel (historique) avec, pour une personne du
 * module Personnel, son identifiant. Une valeur historique absente des listes reste affichée.
 */
export function ResponsibleSelect({
  id,
  value,
  responsibleId,
  site,
  onChange,
  emptyLabel,
  ...props
}: {
  id: string;
  value: string;
  responsibleId?: string | null;
  site: Site;
  onChange: (name: string, responsibleId: string | null) => void;
  /** Libellé de l'option vide (« À affecter par le staff », « Désigner un responsable »). */
  emptyLabel: string;
} & Omit<React.ComponentProps<"select">, "value" | "onChange" | "id">) {
  const { items } = usePersonnel();
  const staff = items.filter((p) => isActive(p) && p.siteId === site).sort(comparePeople);
  const selectedPerson = responsibleId ? staff.find((p) => p.id === responsibleId) : undefined;
  const legacy = RESPONSIBLES as readonly string[];
  const historical = value && !selectedPerson && !legacy.includes(value) ? value : null;
  const selectValue = selectedPerson ? `${PERSON_PREFIX}${selectedPerson.id}` : value;

  return (
    <NativeSelect
      id={id}
      value={selectValue}
      onChange={(e) => {
        const next = e.target.value;
        if (next.startsWith(PERSON_PREFIX)) {
          const person = staff.find((p) => p.id === next.slice(PERSON_PREFIX.length));
          if (person) onChange(responsibleLabel(person), person.id);
          return;
        }
        // Valeur historique : on conserve l'identifiant éventuellement enregistré avec elle.
        onChange(next, next && next === historical ? (responsibleId ?? null) : null);
      }}
      {...props}
    >
      <option value="">{emptyLabel}</option>
      <optgroup label="Responsables HSE (démonstration)">
        {legacy.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </optgroup>
      {staff.length ? (
        <optgroup label={`Personnel du chantier · ${siteNameOf(site)}`}>
          {staff.map((p) => (
            <option key={p.id} value={`${PERSON_PREFIX}${p.id}`}>
              {responsibleLabel(p)}
            </option>
          ))}
        </optgroup>
      ) : null}
      {historical ? (
        <optgroup label="Valeur enregistrée">
          <option value={historical}>{historical}</option>
        </optgroup>
      ) : null}
    </NativeSelect>
  );
}
