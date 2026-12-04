"use client";

import { useState } from "react";

import { ConfirmInline } from "@/components/Feedback";
import { BackIcon, CalendarIcon, CheckCircleIcon } from "@/components/Icons";
import { NameEditor } from "@/components/NameEditor";
import { ActionButton } from "@/components/PackageCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Timeline } from "@/components/Timeline";
import { formatEstimatedDelivery, formatPlace, formatShortDate, formatSubStatus } from "@/lib/formatters";
import { type StoredPackage, displayName } from "@/lib/packageStore";
import type { TrackingLanguage } from "@/lib/translationTypes";

interface PackageDetailProps {
  item: StoredPackage;
  language: TrackingLanguage;
  translate: (text: string) => string;
  translationUnavailable: boolean;
  showOriginal: boolean;
  onShowOriginalChange: (value: boolean) => void;
  onBack: () => void;
  onRename: (name: string) => void;
  onArchiveChange: (archived: boolean) => void;
  onDelete: () => void;
}

export function PackageDetail({
  item,
  language,
  translate,
  translationUnavailable,
  showOriginal,
  onShowOriginalChange,
  onBack,
  onRename,
  onArchiveChange,
  onDelete,
}: PackageDetailProps) {
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  const result = item.result;
  const events = result?.events ?? [];
  const isArchived = item.archivedAt !== null;
  const isDelivered = item.status === "Delivered";
  const mainCarrier =
    result?.carrierNames[0] ??
    item.carrierName ??
    (result?.carrierCode ? `Corriere #${result.carrierCode}` : null);
  const lastMileCarriers = result?.carrierNames.slice(1) ?? [];
  const origin = formatPlace(result?.origin ?? null);
  const destination = formatPlace(result?.destination ?? null);
  const estimated = !isDelivered && item.estimatedDelivery ? formatEstimatedDelivery(item.estimatedDelivery) : null;
  const deliveredOn = isDelivered ? formatShortDate(item.deliveredAt) : null;
  const subStatus = formatSubStatus(item.subStatus, language);

  const hasTranslatedText = events.some((event) => translate(event.description) !== event.description);
  const getDescription = (text: string) => (showOriginal ? text : translate(text));

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(item.number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard non disponibile: nessuna azione.
    }
  };

  return (
    <article className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
      >
        <BackIcon className="size-4" />
        I miei pacchi
      </button>

      <section className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {renaming ? (
                <NameEditor initialName={item.name ?? ""} onSave={onRename} onClose={() => setRenaming(false)} />
              ) : (
                <h2 className="text-xl font-semibold break-words text-zinc-900 dark:text-zinc-50">{displayName(item)}</h2>
              )}
              {mainCarrier && (
                <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                  {mainCarrier}
                  {lastMileCarriers.length > 0 && ` · consegna finale: ${lastMileCarriers.join(", ")}`}
                </p>
              )}
            </div>
            <div className="flex flex-col items-end gap-1">
              <StatusBadge status={item.status} hasEvents={events.length > 0} language={language} />
              {subStatus && <span className="text-xs text-zinc-500 dark:text-zinc-400">{subStatus}</span>}
            </div>
          </div>

          <button
            type="button"
            onClick={copyNumber}
            className="inline-flex max-w-full items-center gap-2 rounded-lg bg-zinc-100 px-2.5 py-1 font-mono text-sm text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            title="Copia il codice"
          >
            <span className="truncate">{item.number}</span>
            <span className="shrink-0 font-sans text-xs text-zinc-500 dark:text-zinc-400">{copied ? "Copiato" : "Copia"}</span>
          </button>

          {estimated && (
            <div className="flex items-center gap-3 rounded-2xl bg-orange-50 p-4 text-orange-900 dark:bg-orange-950/40 dark:text-orange-200">
              <CalendarIcon className="size-6 shrink-0 text-orange-500" />
              <div>
                <p className="text-xs font-medium text-orange-700 dark:text-orange-300">Arrivo previsto</p>
                <p className="text-lg font-bold first-letter:uppercase">{estimated.long}</p>
              </div>
            </div>
          )}

          {deliveredOn && (
            <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircleIcon className="size-6 shrink-0 text-emerald-500" />
              <div>
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Consegnato</p>
                <p className="text-lg font-bold">{deliveredOn}</p>
              </div>
            </div>
          )}

          {((origin && destination) || result?.daysInTransit) && (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {origin && destination && (
                <div className="rounded-2xl bg-zinc-50 p-3.5 sm:col-span-2 dark:bg-zinc-800/60">
                  <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Percorso</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-x-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    <span>{origin}</span>
                    <span className="text-orange-500" aria-hidden>
                      →
                    </span>
                    <span className="sr-only">verso</span>
                    <span>{destination}</span>
                  </dd>
                </div>
              )}
              {result?.daysInTransit && (
                <div className="rounded-2xl bg-zinc-50 p-3.5 dark:bg-zinc-800/60">
                  <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">In viaggio da</dt>
                  <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {result.daysInTransit === 1 ? "1 giorno" : `${result.daysInTransit} giorni`}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {confirmDelete ? (
            <ConfirmInline
              question={`Eliminare ${displayName(item)}?`}
              confirmLabel="Elimina"
              onConfirm={onDelete}
              onCancel={() => setConfirmDelete(false)}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {!renaming && <ActionButton label="Rinomina" onClick={() => setRenaming(true)} />}
              <ActionButton label={isArchived ? "Ripristina" : "Archivia"} onClick={() => onArchiveChange(!isArchived)} />
              <ActionButton label="Elimina" tone="danger" onClick={() => setConfirmDelete(true)} />
            </div>
          )}
        </div>

        <div className="border-t border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Aggiornamenti
              {events.length > 0 && <span className="ml-1.5 font-normal text-zinc-500">({events.length})</span>}
            </h3>
            {(hasTranslatedText || showOriginal) && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <input
                  type="checkbox"
                  role="switch"
                  checked={showOriginal}
                  onChange={(event) => onShowOriginalChange(event.target.checked)}
                  className="peer sr-only"
                />
                <span
                  className="relative h-5 w-9 rounded-full bg-zinc-300 transition peer-checked:bg-orange-500 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orange-500 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4 dark:bg-zinc-700"
                  aria-hidden
                />
                Mostra testo originale
              </label>
            )}
          </div>

          {translationUnavailable && !showOriginal && events.length > 0 && (
            <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">Traduzione non disponibile: mostro il testo originale.</p>
          )}

          {events.length > 0 ? (
            <Timeline events={events} showCarrier={(result?.carrierNames.length ?? 0) > 1} getDescription={getDescription} />
          ) : (
            <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
              Il corriere non ha ancora pubblicato aggiornamenti. 17TRACK continua a controllare: usa &quot;Aggiorna
              tutti&quot; tra qualche minuto, non consuma quota.
            </p>
          )}
        </div>
      </section>
    </article>
  );
}
