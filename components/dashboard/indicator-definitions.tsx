import { BookOpen } from "lucide-react";

const ITEMS: Array<[string, string]> = [
  ["Taux de fréquence interne (TF)", "(accidents avec arrêt non mortels + accidents mortels) × 1 000 000 / heures travaillées. Convention de démonstration à valider par l'entreprise."],
  ["Taux de gravité (TG)", "journées perdues × 1 000 / heures travaillées. Convention de démonstration à valider par l'entreprise."],
  ["Complétude des bilans", "un taux n'est calculé que si chaque chantier sélectionné a un bilan pour le mois et que toutes ses valeurs sont renseignées, avec des heures travaillées supérieures à zéro. Pour plusieurs chantiers, numérateurs et dénominateurs sont additionnés : les taux des chantiers ne sont jamais moyennés."],
  ["Valeur manquante ou zéro", "« À renseigner » signale une valeur non saisie ; « N/D » un indicateur non calculable. Un zéro saisi est une vraie valeur et s'affiche « 0 ». Une valeur manquante n'est jamais tracée à zéro."],
  ["Échéances réalisées", "échéances d'inspection enregistrées réalisées / échéances enregistrées échues (ou déjà réalisées) sur la période. Chaque échéance compte une fois ; une inspection hors planning n'est pas comptée. Les échéances antérieures à la v1.3.0 ne sont pas reconstituées."],
  ["Contrôles conformes", "contrôles conformes / (conformes + non conformes), d'après les résultats enregistrés des inspections. Les points « Non applicable » sont exclus. Clôturer l'anomalie ensuite ne modifie pas ce résultat historique."],
  ["Documents des équipements", "statut actuel (au jour de consultation) de chacun des 7 documents des matériels actifs du chantier. Les matériels archivés sont exclus et les dates Du / au ne s'appliquent pas."],
  ["État des anomalies", "observations issues d'inspections : « À valider » (correction déclarée en attente de validation) est regroupé avec « En cours »."],
];

export function IndicatorDefinitions() {
  return (
    <details className="group mt-6 rounded-xl border border-line bg-white p-4 sm:p-5">
      <summary className="flex cursor-pointer items-center gap-2 font-bold select-none">
        <BookOpen className="size-4 text-brand-teal" aria-hidden /> Comprendre les indicateurs
      </summary>
      <dl className="mt-3 grid gap-3 text-[13px] md:grid-cols-2">
        {ITEMS.map(([term, def]) => (
          <div key={term}>
            <dt className="font-semibold">{term}</dt>
            <dd className="mt-0.5 text-ink-soft">{def}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 rounded-lg bg-surface-muted px-3 py-2 text-xs text-ink-muted">
        Indicateurs internes de démonstration, calculés à partir de données fictives : ils ne constituent ni une certification
        officielle ni une déclaration réglementaire.
      </p>
    </details>
  );
}
