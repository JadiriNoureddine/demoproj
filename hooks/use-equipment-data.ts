"use client";

import { useSyncExternalStore } from "react";
import { documentsCollection, equipmentCollection, inspectionsCollection } from "@/lib/stores";

export function useEquipment() {
  return useSyncExternalStore(equipmentCollection.subscribe, equipmentCollection.getSnapshot, equipmentCollection.getServerSnapshot);
}

export function useEquipmentDocuments() {
  return useSyncExternalStore(documentsCollection.subscribe, documentsCollection.getSnapshot, documentsCollection.getServerSnapshot);
}

export function useInspections() {
  return useSyncExternalStore(inspectionsCollection.subscribe, inspectionsCollection.getSnapshot, inspectionsCollection.getServerSnapshot);
}
