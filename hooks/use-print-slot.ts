"use client";

import { useEffect, useId, useSyncExternalStore } from "react";

/**
 * Plusieurs rapports imprimables peuvent être montés en même temps (fenêtres imbriquées).
 * Seul le dernier ouvert est imprimé.
 */
const stack: string[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePrintSlot(): boolean {
  const id = useId();
  useEffect(() => {
    stack.push(id);
    emit();
    return () => {
      const index = stack.lastIndexOf(id);
      if (index >= 0) stack.splice(index, 1);
      emit();
    };
  }, [id]);
  return useSyncExternalStore(
    subscribe,
    () => stack[stack.length - 1] === id,
    () => false,
  );
}
