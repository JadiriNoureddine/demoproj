"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "@/lib/dates";

const noop = () => () => {};

/** Date du jour côté client ; chaîne vide pendant le rendu serveur (pas d'écart d'hydratation). */
export function useToday(): string {
  return useSyncExternalStore(noop, todayIso, () => "");
}
