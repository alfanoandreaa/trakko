"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { chunkTexts, requestTranslations } from "@/lib/apiClient";
import { canSkipTranslation } from "@/lib/languageGuess";
import { createStorageStore, safeJsonParse } from "@/lib/storageStore";
import type { TrackingLanguage, TranslateErrorCode } from "@/lib/translationTypes";

// --- Cache delle traduzioni in localStorage (chiave: lingua + testo) ---

interface TranslationCache {
  version: 1;
  entries: Record<string, string>;
}

const maxCachedTranslations = 1_500;
const emptyCache: TranslationCache = { version: 1, entries: {} };

const translationStore = createStorageStore<TranslationCache>({
  key: "trakko-translations",
  fallback: emptyCache,
  parse: (raw) => {
    const value = safeJsonParse(raw);
    if (typeof value !== "object" || value === null) return emptyCache;
    const stored = value as Partial<TranslationCache>;
    if (stored.version !== 1 || typeof stored.entries !== "object" || stored.entries === null) return emptyCache;
    return { version: 1, entries: stored.entries };
  },
  serialize: (cache) => JSON.stringify(cache),
});

function cacheKey(language: TrackingLanguage, text: string): string {
  return `${language}|${text}`;
}

function addToCache(language: TrackingLanguage, texts: string[], translations: string[]) {
  translationStore.update((current) => {
    const entries = { ...current.entries };
    texts.forEach((text, index) => {
      const key = cacheKey(language, text);
      delete entries[key];
      entries[key] = translations[index] ?? text;
    });
    // Le chiavi mantengono l'ordine di inserimento: togliamo le più vecchie.
    const keys = Object.keys(entries);
    for (const key of keys.slice(0, Math.max(0, keys.length - maxCachedTranslations))) {
      delete entries[key];
    }
    return { version: 1, entries };
  });
}

// --- Stato degli errori (in memoria): evita di riprovare a raffica se DeepL non risponde ---

type FailureState = Partial<Record<TrackingLanguage, { code: TranslateErrorCode; at: number }>>;

let failures: FailureState = {};
const failureListeners = new Set<() => void>();
const retryAfterFailureMs = 5 * 60_000;
const inFlight = new Set<string>();

function setFailure(language: TrackingLanguage, code: TranslateErrorCode | null) {
  const next = { ...failures };
  if (code) next[language] = { code, at: Date.now() };
  else delete next[language];
  failures = next;
  failureListeners.forEach((listener) => listener());
}

function subscribeFailures(listener: () => void) {
  failureListeners.add(listener);
  return () => failureListeners.delete(listener);
}

const noFailures: FailureState = {};

// --- Hook ---

/**
 * Traduce (con cache) le descrizioni degli eventi nella lingua scelta.
 * Se la traduzione non è disponibile restituisce il testo originale.
 */
export function useTranslations(texts: string[], language: TrackingLanguage) {
  const cache = useSyncExternalStore(
    translationStore.subscribe,
    translationStore.getSnapshot,
    translationStore.getServerSnapshot,
  );
  const failureState = useSyncExternalStore(subscribeFailures, () => failures, () => noFailures);

  const missing = useMemo(() => {
    const unique = [...new Set(texts.map((text) => text.trim()).filter((text) => text.length > 0))];
    return unique.filter(
      (text) => !canSkipTranslation(text, language) && cache.entries[cacheKey(language, text)] === undefined,
    );
  }, [texts, language, cache]);

  const missingKey = missing.join("\u0000");

  useEffect(() => {
    if (missingKey.length === 0) return;
    const lastFailure = failures[language];
    if (lastFailure && Date.now() - lastFailure.at < retryAfterFailureMs) return;

    const toRequest = missingKey.split("\u0000").filter((text) => !inFlight.has(cacheKey(language, text)));
    if (toRequest.length === 0) return;
    toRequest.forEach((text) => inFlight.add(cacheKey(language, text)));

    void (async () => {
      try {
        for (const chunk of chunkTexts(toRequest)) {
          const response = await requestTranslations(chunk, language);
          if (!response.ok) {
            setFailure(language, response.error.code);
            return;
          }
          addToCache(language, chunk, response.translations);
        }
        setFailure(language, null);
      } finally {
        toRequest.forEach((text) => inFlight.delete(cacheKey(language, text)));
      }
    })();
  }, [missingKey, language]);

  const translate = useCallback(
    (text: string): string => {
      const trimmed = text.trim();
      if (canSkipTranslation(trimmed, language)) return text;
      return cache.entries[cacheKey(language, trimmed)] ?? text;
    },
    [cache, language],
  );

  /** true se alcuni testi non sono tradotti perché la traduzione non è disponibile. */
  const unavailable = missing.length > 0 && failureState[language] !== undefined;

  return { translate, unavailable, loading: missing.length > 0 && !unavailable };
}
