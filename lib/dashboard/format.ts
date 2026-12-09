/** Mise en forme des indicateurs (arrondi pour l'affichage uniquement). */

const nf = (digits: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: digits });

/** Valeur saisie : « À renseigner » si absente (jamais zéro). */
export function formatMeasure(value: number | null, digits = 0): string {
  return value === null ? "À renseigner" : nf(digits).format(value);
}

/** Indicateur calculé : « N/D » s'il ne peut pas être calculé. */
export function formatRate(value: number | null, digits = 2): string {
  return value === null ? "N/D" : nf(digits).format(Number(value.toFixed(digits)));
}

export function formatPercent(value: number | null, digits = 0): string {
  return value === null ? "N/D" : `${nf(digits).format(Number(value.toFixed(digits)))} %`;
}
