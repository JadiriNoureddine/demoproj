"use client";

import { useSyncExternalStore } from "react";
import { observationsCollection } from "@/lib/stores";

/** Liste des observations persistées (instantané « non prêt » côté serveur). */
export function useObservations() {
  const snap = useSyncExternalStore(
    observationsCollection.subscribe,
    observationsCollection.getSnapshot,
    observationsCollection.getServerSnapshot,
  );
  return { ready: snap.ready, observations: snap.items, persistent: snap.persistent };
}
