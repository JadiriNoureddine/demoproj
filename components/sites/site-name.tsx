"use client";

import { useSiteName } from "@/hooks/use-sites";
import type { SiteId } from "@/types/site";

/** Nom actuel d'un chantier (suit les renommages ; référence inconnue signalée). */
export function SiteName({ id }: { id: SiteId }) {
  return <>{useSiteName()(id)}</>;
}
