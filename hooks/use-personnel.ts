"use client";

import { useSyncExternalStore } from "react";
import { personnelAttachmentsCollection, personnelCollection, trainingsCollection } from "@/lib/stores";

export function usePersonnel() {
  return useSyncExternalStore(personnelCollection.subscribe, personnelCollection.getSnapshot, personnelCollection.getServerSnapshot);
}

export function useTrainings() {
  return useSyncExternalStore(trainingsCollection.subscribe, trainingsCollection.getSnapshot, trainingsCollection.getServerSnapshot);
}

export function usePersonnelAttachments() {
  return useSyncExternalStore(
    personnelAttachmentsCollection.subscribe,
    personnelAttachmentsCollection.getSnapshot,
    personnelAttachmentsCollection.getServerSnapshot,
  );
}
