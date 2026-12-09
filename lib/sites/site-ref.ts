import { LEGACY_SITE_ALIASES } from "@/data/sites";
import type { SiteId } from "@/types/site";

/**
 * Référence de chantier relue depuis le stockage : un ancien nom (v1.0 à v1.3) est converti
 * en identifiant stable ; toute autre chaîne non vide est conservée telle quelle (une
 * référence inconnue n'est jamais ignorée silencieusement). `null` si la valeur est inutilisable.
 */
export function normalizeSiteRef(value: unknown): SiteId | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return null;
  return LEGACY_SITE_ALIASES[v] ?? v;
}
