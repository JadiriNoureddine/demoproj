import { resetBootstrap } from "@/lib/storage/bootstrap";
import { invalidateAll } from "@/lib/storage/collection";
import { kvCommit, resetKvForTests } from "@/lib/storage/kv";

/** Repart d'un stockage (en mémoire) vide, éventuellement pré-rempli. */
export function resetStorage(initial: Record<string, unknown> = {}) {
  resetKvForTests();
  resetBootstrap();
  const entries = Object.entries(initial).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)] as [string, string]);
  if (entries.length) kvCommit(entries);
  invalidateAll();
}
