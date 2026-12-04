"use client";

import { useEffect, useRef, useState } from "react";

import { SearchHistory } from "@/components/SearchHistory";
import { TrackResultCard } from "@/components/TrackResultCard";
import { useSearchHistory } from "@/hooks/useSearchHistory";
import { MAX_NUMBER_LENGTH, normalizeTrackingNumber, validateTrackingNumber } from "@/lib/trackingNumber";
import type { TrackApiResponse, TrackMode, TrackResult } from "@/lib/trackTypes";

const maxPollAttempts = 5;
const pollIntervalMs = 4000;

type TrackState =
  | { phase: "idle" }
  | { phase: "loading"; number: string; attempt: number }
  | { phase: "done"; result: TrackResult; stillPending: boolean }
  | { phase: "error"; message: string };

class RequestCancelledError extends Error {}

export function Tracker() {
  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [state, setState] = useState<TrackState>({ phase: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const { entries, saveEntry, removeEntry, clearHistory } = useSearchHistory();

  useEffect(() => () => abortRef.current?.abort(), []);

  const isLoading = state.phase === "loading";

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

    setState({ phase: "loading", number, attempt: 0 });

    try {
      let response = await requestTracking(number, "start", controller.signal);
      let attempt = 0;

      while (response.ok && response.pending && attempt < maxPollAttempts) {
        attempt += 1;
        setState({ phase: "loading", number, attempt });
        await wait(pollIntervalMs, controller.signal);
        response = await requestTracking(number, "poll", controller.signal);
      }

      if (!response.ok) {
        setState({ phase: "error", message: response.error.message });
        return;
      }

      if (!response.result) {
        setState({
          phase: "error",
          message:
            "17TRACK non ha ancora informazioni per questo codice. Riprova tra qualche minuto: cercarlo di nuovo non consuma quota.",
        });
        saveEntry({ number, carrierName: null, status: null });
        return;
      }

      setState({ phase: "done", result: response.result, stillPending: response.pending });
      saveEntry({
        number,
        carrierName: response.result.carrierNames[0] ?? null,
        status: response.result.status,
      });
    } catch (error) {
      if (error instanceof RequestCancelledError) return;
      setState({ phase: "error", message: "Connessione assente o instabile. Controlla la rete e riprova." });
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runTracking(inputValue);
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} noValidate className="space-y-2">
        <label htmlFor="tracking-number" className="sr-only">
          Codice di spedizione
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="tracking-number"
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={MAX_NUMBER_LENGTH + 20}
            placeholder="Incolla il codice di tracciamento"
            value={inputValue}
            onChange={(event) => {
              setInputValue(event.target.value);
              if (inputError) setInputError(null);
            }}
            aria-invalid={inputError !== null}
            aria-describedby={inputError ? "tracking-number-error" : undefined}
            className="h-14 w-full min-w-0 rounded-2xl border border-zinc-300 bg-white px-4 font-mono text-base text-zinc-900 shadow-sm transition outline-none placeholder:font-sans placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 aria-invalid:border-red-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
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
          <p id="tracking-number-error" role="alert" className="pl-1 text-sm text-red-600 dark:text-red-400">
            {inputError}
          </p>
        )}
      </form>

      <div aria-live="polite">
        {state.phase === "loading" && <LoadingCard attempt={state.attempt} />}
        {state.phase === "error" && <ErrorCard message={state.message} />}
        {state.phase === "done" && <TrackResultCard result={state.result} stillPending={state.stillPending} />}
      </div>

      <SearchHistory
        entries={entries}
        disabled={isLoading}
        onSelect={(number) => void runTracking(number)}
        onRemove={removeEntry}
        onClear={clearHistory}
      />
    </div>
  );
}

async function requestTracking(number: string, mode: TrackMode, signal: AbortSignal): Promise<TrackApiResponse> {
  let response: Response;
  try {
    response = await fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number, mode }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw new RequestCancelledError();
    throw error;
  }

  try {
    return (await response.json()) as TrackApiResponse;
  } catch {
    return {
      ok: false,
      error: { code: "UPSTREAM", message: "Il server ha risposto in modo inatteso. Riprova tra poco." },
    };
  }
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

function LoadingCard({ attempt }: { attempt: number }) {
  const message =
    attempt === 0
      ? "Rilevo il corriere e recupero le informazioni…"
      : `17TRACK sta ancora raccogliendo i dati (tentativo ${attempt} di ${maxPollAttempts})…`;

  return (
    <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">
        <Spinner className="text-orange-500" />
        {message}
      </div>
      <div className="mt-5 space-y-3" aria-hidden>
        <div className="h-5 w-1/3 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-2/3 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-1/2 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 size-5 shrink-0" aria-hidden>
        <path
          fillRule="evenodd"
          d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
          clipRule="evenodd"
        />
      </svg>
      <p className="leading-relaxed">{message}</p>
    </div>
  );
}

function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`size-5 animate-spin ${className}`} aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity={0.25} strokeWidth={3} />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
