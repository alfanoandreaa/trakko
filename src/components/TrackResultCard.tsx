"use client";

import { useState } from "react";

import { StatusBadge } from "@/components/StatusBadge";
import { Timeline } from "@/components/Timeline";
import { formatEstimatedDelivery, formatPlace, formatSubStatus } from "@/lib/formatters";
import type { TrackResult } from "@/lib/trackTypes";

interface TrackResultCardProps {
  result: TrackResult;
  stillPending: boolean;
}

export function TrackResultCard({ result, stillPending }: TrackResultCardProps) {
  const [copied, setCopied] = useState(false);

  const mainCarrier = result.carrierNames[0] ?? (result.carrierCode ? `Corriere #${result.carrierCode}` : "Corriere sconosciuto");
  const lastMileCarriers = result.carrierNames.slice(1);
  const origin = formatPlace(result.origin);
  const destination = formatPlace(result.destination);
  const estimated = result.estimatedDelivery ? formatEstimatedDelivery(result.estimatedDelivery) : null;
  const subStatus = formatSubStatus(result.subStatus);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(result.number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard non disponibile: nessuna azione.
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">Corriere</p>
            <h2 className="mt-0.5 text-xl font-semibold break-words text-zinc-900 dark:text-zinc-50">{mainCarrier}</h2>
            {lastMileCarriers.length > 0 && (
              <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                Consegna finale: {lastMileCarriers.join(", ")}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1">
            <StatusBadge status={result.status} />
            {subStatus && <span className="text-xs text-zinc-500 dark:text-zinc-400">{subStatus}</span>}
          </div>
        </div>

        <button
          type="button"
          onClick={copyNumber}
          className="group inline-flex max-w-full items-center gap-2 rounded-lg bg-zinc-100 px-2.5 py-1 font-mono text-sm text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
          title="Copia il codice"
        >
          <span className="truncate">{result.number}</span>
          <span className="shrink-0 font-sans text-xs text-zinc-500 dark:text-zinc-400">{copied ? "Copiato" : "Copia"}</span>
        </button>

        {(origin || destination || estimated || result.daysInTransit) && (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(origin || destination) && (
              <div className="rounded-2xl bg-zinc-50 p-3.5 sm:col-span-2 dark:bg-zinc-800/60">
                <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Percorso</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-x-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  <span>{origin ?? "Origine sconosciuta"}</span>
                  <span className="text-orange-500" aria-hidden>→</span>
                  <span className="sr-only">verso</span>
                  <span>{destination ?? "Destinazione sconosciuta"}</span>
                </dd>
              </div>
            )}
            {estimated && (
              <div className="rounded-2xl bg-zinc-50 p-3.5 dark:bg-zinc-800/60">
                <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Consegna stimata</dt>
                <dd className="mt-1 text-sm font-medium text-zinc-900 first-letter:uppercase dark:text-zinc-100">{estimated}</dd>
              </div>
            )}
            {result.daysInTransit && (
              <div className="rounded-2xl bg-zinc-50 p-3.5 dark:bg-zinc-800/60">
                <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">In viaggio da</dt>
                <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {result.daysInTransit === 1 ? "1 giorno" : `${result.daysInTransit} giorni`}
                </dd>
              </div>
            )}
          </dl>
        )}
      </div>

      <div className="border-t border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
        <h3 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Aggiornamenti{result.events.length > 0 && <span className="ml-1.5 font-normal text-zinc-500">({result.events.length})</span>}
        </h3>
        {result.events.length > 0 ? (
          <Timeline events={result.events} showCarrier={result.carrierNames.length > 1} />
        ) : (
          <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            {stillPending
              ? "Il corriere non ha ancora pubblicato aggiornamenti. 17TRACK continua a controllare: riprova tra qualche minuto, cercare di nuovo questo codice non consuma quota."
              : "Nessun aggiornamento disponibile."}
          </p>
        )}
      </div>
    </section>
  );
}
