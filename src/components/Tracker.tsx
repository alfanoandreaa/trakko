"use client";

import { useSearchParams } from "next/navigation";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";

import { ErrorCard, LoadingCard } from "@/components/Feedback";
import { Spinner } from "@/components/Icons";
import { type CollectionTab, PackageCollection } from "@/components/PackageCollection";
import { PackageDetail } from "@/components/PackageDetail";
import { type ToastMessage, Toasts } from "@/components/Toasts";
import { autoRefreshAfterMs, usePackages } from "@/hooks/usePackages";
import { useSettings } from "@/hooks/useSettings";
import { useTranslations } from "@/hooks/useTranslations";
import { RequestCancelledError, requestTracking } from "@/lib/apiClient";
import { type StoredPackage, displayName, packageStore } from "@/lib/packageStore";
import { MAX_NUMBER_LENGTH, normalizeTrackingNumber, validateTrackingNumber } from "@/lib/trackingNumber";
import type { TrackApiResponse } from "@/lib/trackTypes";

const maxPollAttempts = 5;
const pollIntervalMs = 4000;
const detailParam = "pacco";

type SearchState =
  | { phase: "idle" }
  | { phase: "loading"; number: string; attempt: number }
  | { phase: "error"; message: string };

export function Tracker() {
  // La raccolta vive in localStorage: questo componente si renderizza solo nel browser.
  use(browser("La raccolta dei pacchi è salvata nel browser."));

  const searchParams = useSearchParams();
  const selectedNumber = searchParams.get(detailParam);

  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [search, setSearch] = useState<SearchState>({ phase: "idle" });
  const [tab, setTab] = useState<CollectionTab>("active");
  const [isEditingName, setIsEditingName] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const openedFromAppRef = useRef(false);
  const toastIdRef = useRef(0);

  const { settings } = useSettings();
  const language = settings.trackingLanguage;
  const packages = usePackages();
  const { collection, active, archived, refreshAll } = packages;

  const selected = selectedNumber
    ? (collection.packages.find((item) => item.number === selectedNumber) ?? null)
    : null;

  // Testi da tradurre: la timeline del dettaglio, oppure l'ultimo evento delle card visibili.
  const textsToTranslate = useMemo(() => {
    if (selected) return selected.result?.events.map((event) => event.description) ?? [];
    const visible = tab === "active" ? active : archived;
    return visible.flatMap((item) => (item.lastEvent ? [item.lastEvent.description] : []));
  }, [selected, tab, active, archived]);
  const { translate, unavailable } = useTranslations(textsToTranslate, language);

  const pushToast = useCallback((message: string, tone: ToastMessage["tone"] = "success") => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const announceArchived = useCallback(
    (items: StoredPackage[]) => {
      for (const item of items) {
        pushToast(`${displayName(item)} consegnato, spostato in archivio`);
      }
    },
    [pushToast],
  );

  const runRefresh = useCallback(
    async (manual: boolean) => {
      const outcome = await refreshAll();
      announceArchived(outcome.newlyArchived);
      if (outcome.error && manual) {
        pushToast(`Aggiornamento non riuscito: ${outcome.error.message}`, "error");
      }
    },
    [refreshAll, announceArchived, pushToast],
  );

  // Aggiornamento automatico all'apertura (e al ritorno sulla pagina) se l'ultimo ha più di 10 minuti.
  useEffect(() => {
    const refreshIfStale = () => {
      if (document.visibilityState !== "visible") return;
      const { lastRefreshAt } = packageStore.getSnapshot();
      if (lastRefreshAt === null || Date.now() - lastRefreshAt > autoRefreshAfterMs) {
        void runRefresh(false);
      }
    };
    refreshIfStale();
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => document.removeEventListener("visibilitychange", refreshIfStale);
  }, [runRefresh]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const openDetail = useCallback((number: string) => {
    openedFromAppRef.current = true;
    window.history.pushState(null, "", `?${detailParam}=${encodeURIComponent(number)}`);
    window.scrollTo({ top: 0 });
  }, []);

  const closeDetail = useCallback(() => {
    if (openedFromAppRef.current) {
      openedFromAppRef.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const runTracking = async (rawNumber: string) => {
    const number = normalizeTrackingNumber(rawNumber);
    const validationError = validateTrackingNumber(number);
    setInputValue(number);
    if (validationError) {
      setInputError(validationError);
      return;
    }
    setInputError(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setSearch({ phase: "loading", number, attempt: 0 });

    try {
      let response: TrackApiResponse = await requestTracking(number, "start", controller.signal);
      let attempt = 0;
      while (response.ok && response.pending && attempt < maxPollAttempts) {
        attempt += 1;
        setSearch({ phase: "loading", number, attempt });
        await wait(pollIntervalMs, controller.signal);
        response = await requestTracking(number, "poll", controller.signal);
      }

      if (!response.ok) {
        setSearch({ phase: "error", message: response.error.message });
        return;
      }

      // Tracciato con successo (anche se 17TRACK non ha ancora eventi): entra nella raccolta.
      const newlyArchived = packages.saveTracked(number, response.result);
      announceArchived(newlyArchived);
      setSearch({ phase: "idle" });
      setInputValue("");
      if (newlyArchived.length > 0) setTab("archived");
      openDetail(number);
    } catch (error) {
      if (error instanceof RequestCancelledError) return;
      setSearch({ phase: "error", message: "Connessione assente o instabile. Controlla la rete e riprova." });
    }
  };

  const handleDelete = (number: string) => {
    packages.remove(number);
    if (selectedNumber === number) closeDetail();
  };

  const isLoading = search.phase === "loading";

  return (
    <>
      {selected ? (
        <PackageDetail
          key={selected.number}
          item={selected}
          language={language}
          translate={translate}
          translationUnavailable={unavailable}
          showOriginal={showOriginal}
          onShowOriginalChange={setShowOriginal}
          onBack={closeDetail}
          onRename={(name) => packages.rename(selected.number, name)}
          onArchiveChange={(value) => {
            packages.archive(selected.number, value);
            setTab(value ? "archived" : "active");
          }}
          onDelete={() => handleDelete(selected.number)}
        />
      ) : (
        <div className="space-y-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-balance text-zinc-900 sm:text-4xl dark:text-zinc-50">
              Dov&apos;è il tuo pacco?
            </h1>
            <p className="mt-2 text-base text-pretty text-zinc-600 dark:text-zinc-400">
              Incolla il codice: il corriere viene riconosciuto in automatico.
            </p>
          </div>

          {/*
            iOS Safari decide i suggerimenti di compilazione da id, name, label e testi vicini:
            niente parole tipo "spedizione" o "indirizzo". `inert` mentre si rinomina un pacco
            lascia un solo campo attivo, così le frecce ↑ ↓ sopra la tastiera restano disattivate.
          */}
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              void runTracking(inputValue);
            }}
            noValidate
            autoComplete="off"
            inert={isEditingName}
            className="space-y-2"
          >
            <label htmlFor="trkField" className="sr-only">
              Codice di tracciamento
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="trkField"
                name="trkField"
                type="search"
                inputMode="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="go"
                data-1p-ignore
                data-lpignore="true"
                data-form-type="other"
                maxLength={MAX_NUMBER_LENGTH + 20}
                placeholder="Codice di tracciamento"
                value={inputValue}
                onChange={(event) => {
                  setInputValue(event.target.value);
                  if (inputError) setInputError(null);
                }}
                aria-invalid={inputError !== null}
                aria-describedby={inputError ? "trkField-error" : undefined}
                className="h-14 w-full min-w-0 appearance-none rounded-2xl border border-zinc-300 bg-white px-4 font-mono text-base text-zinc-900 shadow-sm transition outline-none placeholder:font-sans placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 aria-invalid:border-red-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-7 text-base font-semibold text-white shadow-sm transition hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading && <Spinner />}
                {isLoading ? "Ricerca…" : "Traccia"}
              </button>
            </div>
            {inputError && (
              <p id="trkField-error" role="alert" className="pl-1 text-sm text-red-600 dark:text-red-400">
                {inputError}
              </p>
            )}
          </form>

          <div aria-live="polite">
            {search.phase === "loading" && (
              <LoadingCard
                message={
                  search.attempt === 0
                    ? "Rilevo il corriere e recupero le informazioni…"
                    : `17TRACK sta ancora raccogliendo i dati (tentativo ${search.attempt} di ${maxPollAttempts})…`
                }
              />
            )}
            {search.phase === "error" && <ErrorCard message={search.message} />}
          </div>

          <PackageCollection
            tab={tab}
            onTabChange={setTab}
            active={active}
            archived={archived}
            language={language}
            getDescription={translate}
            isRefreshing={packages.isRefreshing}
            lastRefreshAt={collection.lastRefreshAt}
            onRefreshAll={() => void runRefresh(true)}
            onOpen={openDetail}
            onRename={packages.rename}
            onArchiveChange={packages.archive}
            onDelete={handleDelete}
            onClearArchive={packages.emptyArchive}
            onEditingChange={setIsEditingName}
          />
        </div>
      )}

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export function TrackerFallback() {
  return (
    <div className="space-y-8" aria-hidden>
      <div className="space-y-3">
        <div className="h-9 w-2/3 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-5 w-full animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-14 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timeoutId);
        reject(new RequestCancelledError());
      },
      { once: true },
    );
  });
}
