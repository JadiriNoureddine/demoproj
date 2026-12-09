/**
 * État client de l'historique des rapports (lecture d'IndexedDB, enregistrement, suppression).
 * Les autres onglets sont prévenus via BroadcastChannel lorsqu'il est disponible.
 */
import { getImage } from "@/lib/image-db";
import { deleteSnapshot, listSnapshots, saveSnapshot } from "@/lib/reports/report-store";
import { prepareSnapshot, shrinkImage } from "@/lib/reports/report-snapshot";
import type { ReportDocument, ReportSnapshot } from "@/types/report";

export interface ReportHistoryState {
  status: "idle" | "loading" | "ready" | "error";
  items: ReportSnapshot[];
  invalid: number;
  error: string | null;
}

const SERVER_STATE: ReportHistoryState = { status: "idle", items: [], invalid: 0, error: null };
let state: ReportHistoryState = SERVER_STATE;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function set(next: Partial<ReportHistoryState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export async function loadReportHistory(): Promise<void> {
  if (state.status === "idle") set({ status: "loading" });
  try {
    const { snapshots, invalid } = await listSnapshots();
    set({ status: "ready", items: snapshots, invalid, error: null });
  } catch (error) {
    set({ status: "error", error: error instanceof Error ? error.message : "Historique des rapports indisponible." });
  }
}

function ensureChannel() {
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("gmc-hse-reports");
  channel.onmessage = () => void loadReportHistory();
}

export function subscribeReportHistory(listener: () => void) {
  listeners.add(listener);
  if (state.status === "idle") {
    ensureChannel();
    void loadReportHistory();
  }
  return () => listeners.delete(listener);
}

export const getReportHistory = () => state;
export const getServerReportHistory = () => SERVER_STATE;

function broadcast() {
  channel?.postMessage("changed");
}

export interface SaveReportResult {
  outcome: "saved" | "duplicate";
  missingPhotos: number;
}

/** Enregistre l'aperçu dans l'historique (instantané immuable, photos recopiées). */
export async function saveReportToHistory(doc: ReportDocument): Promise<SaveReportResult> {
  const prepared = await prepareSnapshot(doc, new Date().toISOString(), getImage, (b) => shrinkImage(b));
  const outcome = await saveSnapshot(prepared.snapshot, prepared.images);
  await loadReportHistory();
  broadcast();
  return { outcome, missingPhotos: prepared.missingPhotos };
}

export async function deleteReportFromHistory(id: string): Promise<void> {
  await deleteSnapshot(id);
  await loadReportHistory();
  broadcast();
}
