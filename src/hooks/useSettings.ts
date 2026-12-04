"use client";

import { useCallback, useSyncExternalStore } from "react";

import { type Settings, settingsStore } from "@/lib/settings";

export function useSettings() {
  const settings = useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.getSnapshot,
    settingsStore.getServerSnapshot,
  );

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    settingsStore.update((current) => ({ ...current, ...patch }));
  }, []);

  return { settings, updateSettings };
}
