"use client";

import { useSyncExternalStore } from "react";
import { monthlyReportsCollection, occurrencesCollection } from "@/lib/stores";

export function useInspectionOccurrences() {
  return useSyncExternalStore(occurrencesCollection.subscribe, occurrencesCollection.getSnapshot, occurrencesCollection.getServerSnapshot);
}

export function useMonthlyReports() {
  return useSyncExternalStore(monthlyReportsCollection.subscribe, monthlyReportsCollection.getSnapshot, monthlyReportsCollection.getServerSnapshot);
}
