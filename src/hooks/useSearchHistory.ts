"use client";

import { useCallback, useSyncExternalStore } from "react";

import type { MainStatus } from "@/lib/trackTypes";

export interface HistoryEntry {
  number: string;
  carrierName: string | null;
  status: MainStatus | null;
  searchedAt: number;
}

const storageKey = "trakko-history";
const maxEntries = 8;
const changeEvent = "trakko-history-change";
const emptyHistory: HistoryEntry[] = [];

let cachedRaw: string | null = null;
let cachedEntries: HistoryEntry[] = emptyHistory;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.number === "string" && typeof entry.searchedAt === "number";
}

function getSnapshot(): HistoryEntry[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedEntries;

  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cachedEntries = Array.isArray(parsed) ? parsed.filter(isHistoryEntry).slice(0, maxEntries) : emptyHistory;
  } catch {
    cachedEntries = emptyHistory;
  }
  return cachedEntries;
}

function getServerSnapshot(): HistoryEntry[] {
  return emptyHistory;
}

function subscribe(onChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey) onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(changeEvent, onChange);
  };
}

function writeEntries(entries: HistoryEntry[]) {
  try {
    if (entries.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(entries));
    }
  } catch {
    // localStorage non disponibile (es. navigazione privata): la cronologia resta vuota.
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function useSearchHistory() {
  const entries = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const saveEntry = useCallback((entry: Omit<HistoryEntry, "searchedAt">) => {
    const current = getSnapshot().filter((item) => item.number !== entry.number);
    writeEntries([{ ...entry, searchedAt: Date.now() }, ...current].slice(0, maxEntries));
  }, []);

  const removeEntry = useCallback((number: string) => {
    writeEntries(getSnapshot().filter((item) => item.number !== number));
  }, []);

  const clearHistory = useCallback(() => {
    writeEntries([]);
  }, []);

  return { entries, saveEntry, removeEntry, clearHistory };
}
