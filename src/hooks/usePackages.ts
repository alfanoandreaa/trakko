"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { requestRefresh } from "@/lib/apiClient";
import {
  type CollectionChange,
  type StoredPackage,
  activePackages,
  applyRefreshItems,
  archivedPackages,
  clearArchive,
  packageStore,
  removePackage,
  renamePackage,
  setArchived,
  upsertTracked,
} from "@/lib/packageStore";
import type { TrackErrorResponse, TrackResult } from "@/lib/trackTypes";

export const autoRefreshAfterMs = 10 * 60_000;

// Stato del giro di aggiornamento, condiviso in memoria (un solo giro alla volta).
let refreshing = false;
const refreshListeners = new Set<() => void>();

function setRefreshing(value: boolean) {
  refreshing = value;
  refreshListeners.forEach((listener) => listener());
}

function subscribeRefreshing(listener: () => void) {
  refreshListeners.add(listener);
  return () => refreshListeners.delete(listener);
}

/** Applica una modifica e restituisce i pacchi appena archiviati per consegna. */
function commit(change: (collection: ReturnType<typeof packageStore.getSnapshot>) => CollectionChange): StoredPackage[] {
  let archived: StoredPackage[] = [];
  packageStore.update((current) => {
    const result = change(current);
    archived = result.newlyArchived;
    return result.collection;
  });
  return archived;
}

export interface RefreshOutcome {
  newlyArchived: StoredPackage[];
  error: TrackErrorResponse["error"] | null;
}

export function usePackages() {
  const collection = useSyncExternalStore(
    packageStore.subscribe,
    packageStore.getSnapshot,
    packageStore.getServerSnapshot,
  );
  const isRefreshing = useSyncExternalStore(subscribeRefreshing, () => refreshing, () => false);

  const active = useMemo(() => activePackages(collection), [collection]);
  const archived = useMemo(() => archivedPackages(collection), [collection]);

  const saveTracked = useCallback(
    (number: string, result: TrackResult | null) =>
      commit((current) => upsertTracked(current, number, result, Date.now())),
    [],
  );

  const rename = useCallback((number: string, name: string) => {
    packageStore.update((current) => renamePackage(current, number, name));
  }, []);

  const archive = useCallback((number: string, value: boolean) => {
    packageStore.update((current) => setArchived(current, number, value, Date.now()));
  }, []);

  const remove = useCallback((number: string) => {
    packageStore.update((current) => removePackage(current, number));
  }, []);

  const emptyArchive = useCallback(() => {
    packageStore.update(clearArchive);
  }, []);

  /** Aggiorna tutti i pacchi in corso (gli archiviati no). Non registra mai codici. */
  const refreshAll = useCallback(async (): Promise<RefreshOutcome> => {
    if (refreshing) return { newlyArchived: [], error: null };
    const numbers = activePackages(packageStore.getSnapshot()).map((item) => item.number);
    if (numbers.length === 0) return { newlyArchived: [], error: null };

    setRefreshing(true);
    try {
      const { items, error } = await requestRefresh(numbers);
      const newlyArchived = commit((current) => applyRefreshItems(current, items, Date.now()));
      return { newlyArchived, error };
    } finally {
      setRefreshing(false);
    }
  }, []);

  return {
    collection,
    active,
    archived,
    isRefreshing,
    saveTracked,
    rename,
    archive,
    remove,
    emptyArchive,
    refreshAll,
  };
}
