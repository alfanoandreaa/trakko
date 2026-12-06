"use client";

import { useSearchParams } from "next/navigation";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";

import { ErrorCard, LoadingCard } from "@/components/Feedback";
import { GlassButton } from "@/components/liquid-glass";
import { BackIcon, Spinner, TrakkoLogo } from "@/components/Icons";
import { type CollectionTab, PackageCollection } from "@/components/PackageCollection";
import { PackageDetail } from "@/components/PackageDetail";
import { SettingsButton } from "@/components/SettingsButton";
import { type ToastMessage, Toasts } from "@/components/Toasts";
import { autoRefreshAfterMs, usePackages } from "@/hooks/usePackages";
import { useSettings } from "@/hooks/useSettings";
import { useTranslations } from "@/hooks/useTranslations";
import { RequestCancelledError, requestTracking } from "@/lib/apiClient";
import { type StoredPackage, displayName, packageStore } from "@/lib/packageStore";
import { MAX_NUMBER_LENGTH, normalizeTrackingNumber, validateTrackingNumber } from "@/lib/trackingNumber";
import type { TrackApiResponse, TrackErrorCode } from "@/lib/trackTypes";

const maxPollAttempts = 5;
const pollIntervalMs = 4000;
const detailParam = "pacco";

type SearchState =
  | { phase: "idle" }
  | { phase: "loading"; number: string; attempt: number }
  | { phase: "error"; number: string; title: string; message: string };

const errorTitles: Partial<Record<TrackErrorCode, string>> = {
  NOT_FOUND: "Codice non trovato",
  CARRIER_NOT_DETECTED: "Corriere non riconosciuto",
  INVALID_INPUT: "Codice non valido",
  QUOTA_DAILY: "Limite di oggi raggiunto",
  QUOTA_MONTHLY: "Quota del mese esaurita",
  RATE_LIMIT: "Troppe richieste",
  LOCAL_RATE_LIMIT: "Troppe richieste",
  NETWORK: "17TRACK non risponde",
};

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

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((current) => [...current.slice(-2), { ...toast, id }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const announceArchived = useCallback(
    (items: StoredPackage[]) => {
      for (const item of items) {
        pushToast({ title: displayName(item), message: "consegnato, spostato in archivio", tone: "success" });
      }
    },
    [pushToast],
  );

  const runRefresh = useCallback(
    async (manual: boolean) => {
      const outcome = await refreshAll();
      announceArchived(outcome.newlyArchived);
      if (outcome.error && manual) {
        pushToast({ message: `Aggiornamento non riuscito: ${outcome.error.message}`, tone: "error" });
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
        setSearch({
          phase: "error",
          number,
          title: errorTitles[response.error.code] ?? "Ricerca non riuscita",
          message: response.error.message,
        });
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
      setSearch({
        phase: "error",
        number,
        title: "Connessione assente",
        message: "Connessione assente o instabile. Controlla la rete e riprova.",
      });
    }
  };

  const handleDelete = (number: string) => {
    packages.remove(number);
    if (selectedNumber === number) closeDetail();
  };

  const isLoading = search.phase === "loading";

  return (
    <>
      <AppHeader onBack={selected ? closeDetail : null} />

      <main className="flex-1 px-5 pt-3.5 pb-6">
        {selected ? (
          <PackageDetail
            key={selected.number}
            item={selected}
            language={language}
            translate={translate}
            translationUnavailable={unavailable}
            showOriginal={showOriginal}
            onShowOriginalChange={setShowOriginal}
            onRename={(name) => packages.rename(selected.number, name)}
            onArchiveChange={(value) => {
              packages.archive(selected.number, value);
              setTab(value ? "archived" : "active");
            }}
            onDelete={() => handleDelete(selected.number)}
          />
        ) : (
          <div className="flex flex-col gap-[22px]">
            <div className="flex flex-col gap-1.5">
              <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-[-0.035em] text-balance text-ink sm:text-4xl">
                Dov&apos;è il tuo pacco?
              </h1>
              <p className="text-[15px] leading-relaxed text-pretty text-muted">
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
              className="flex flex-col gap-2"
            >
              <label htmlFor="trkField" className="sr-only">
                Codice di tracciamento
              </label>
              <div
                className={`flex h-[60px] items-center gap-1.5 rounded-[18px] border bg-surface pr-1.5 pl-4 transition focus-within:border-[1.5px] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 ${
                  inputError ? "border-danger" : "border-line-strong"
                }`}
              >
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
                  className="h-full min-w-0 flex-1 appearance-none bg-transparent font-mono text-base text-ink outline-none placeholder:font-sans placeholder:text-muted/80"
                />
                <GlassButton
                  type="submit"
                  size="lg"
                  material="tinted"
                  disabled={isLoading}
                  icon={isLoading ? <Spinner /> : undefined}
                  iconPosition="start"
                  className="rounded-[13px] bg-accent px-5 text-base font-bold text-on-accent"
                >
                  {isLoading ? "Ricerca…" : "Traccia"}
                </GlassButton>
              </div>
              {inputError && (
                <p id="trkField-error" role="alert" className="pl-1 text-sm text-danger">
                  {inputError}
                </p>
              )}
            </form>

            {search.phase !== "idle" && (
              <div aria-live="polite">
                {search.phase === "loading" && (
                  <LoadingCard
                    title={search.attempt === 0 ? "Rilevo il corriere…" : "17TRACK sta raccogliendo i dati"}
                    detail={
                      search.attempt === 0
                        ? "Recupero le informazioni sulla spedizione"
                        : `Tentativo ${search.attempt} di ${maxPollAttempts} · riprovo ogni ${pollIntervalMs / 1000} secondi`
                    }
                    progress={(search.attempt + 1) / (maxPollAttempts + 1)}
                  />
                )}
                {search.phase === "error" && (
                  <ErrorCard
                    title={search.title}
                    message={search.message}
                    onRetry={() => void runTracking(search.number)}
                  />
                )}
              </div>
            )}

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
      </main>

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

function AppHeader({ onBack }: { onBack: (() => void) | null }) {
  return (
    <header className="flex items-center justify-between pt-3.5 pr-4 pb-1.5 pl-5">
      {onBack ? (
        <GlassButton
          onClick={onBack}
          material="tinted"
          icon={<BackIcon />}
          iconPosition="start"
          className="-ml-1 gap-1 bg-surface-2 pr-4 pl-2.5 text-[15px] text-ink"
        >
          I miei pacchi
        </GlassButton>
      ) : (
        <TrakkoLogo />
      )}
      <SettingsButton />
    </header>
  );
}

export function TrackerFallback() {
  return (
    <>
      <AppHeader onBack={null} />
      <div className="flex flex-col gap-[22px] px-5 pt-3.5" aria-hidden>
        <div className="flex flex-col gap-2">
          <div className="h-8 w-3/4 animate-pulse rounded-lg bg-surface-2" />
          <div className="h-5 w-full animate-pulse rounded-md bg-surface-2" />
        </div>
        <div className="h-[60px] animate-pulse rounded-[18px] bg-surface-2" />
      </div>
    </>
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
