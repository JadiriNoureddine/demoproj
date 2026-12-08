"use client";

import { useSyncExternalStore } from "react";
import { getServerSnapshot, getSnapshot, subscribe } from "@/lib/observations-store";

/** Liste des observations persistées (instantané « non prêt » côté serveur). */
export function useObservations() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
