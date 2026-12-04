"use client";

import { useState } from "react";

import { ConfirmInline } from "@/components/Feedback";
import { CalendarIcon, CheckCircleIcon } from "@/components/Icons";
import { NameEditor } from "@/components/NameEditor";
import { CardAction } from "@/components/PackageCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Timeline } from "@/components/Timeline";
import {
  formatEstimatedDelivery,
  formatPlace,
  formatRelativeTime,
  formatShortDate,
  formatSubStatus,
  progressStepIndex,
  progressSteps,
} from "@/lib/formatters";
import { type StoredPackage, displayName } from "@/lib/packageStore";
import type { TrackingLanguage } from "@/lib/translationTypes";

interface PackageDetailProps {
  item: StoredPackage;
  language: TrackingLanguage;
  translate: (text: string) => string;
  translationUnavailable: boolean;
  showOriginal: boolean;
  onShowOriginalChange: (value: boolean) => void;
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
    result?.carrierNames[0] ?? item.carrierName ?? (result?.carrierCode ? `Corriere #${result.carrierCode}` : null);
  const lastMileCarriers = result?.carrierNames.slice(1) ?? [];
  const origin = formatPlace(result?.origin ?? null);
  const destination = formatPlace(result?.destination ?? null);
  const estimated = !isDelivered && item.estimatedDelivery ? formatEstimatedDelivery(item.estimatedDelivery) : null;
  const deliveredOn = isDelivered ? formatShortDate(item.deliveredAt) : null;
  const subStatus = formatSubStatus(item.subStatus, language);
  const currentStep = progressStepIndex(item.status);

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
    <article className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={item.status} hasEvents={events.length > 0} language={language} />
          {subStatus && <span className="text-[13px] text-muted">{subStatus}</span>}
        </div>
        {renaming ? (
          <NameEditor initialName={item.name ?? ""} onSave={onRename} onClose={() => setRenaming(false)} />
        ) : (
          <h1
            className={`text-[30px] leading-[1.1] font-extrabold tracking-[-0.035em] break-words text-ink ${
              item.name ? "" : "font-mono text-[26px] tracking-normal"
            }`}
          >
            {displayName(item)}
          </h1>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {mainCarrier && (
            <span className="text-sm text-muted">
              {mainCarrier}
              {lastMileCarriers.length > 0 && ` → ${lastMileCarriers.join(", ")}`}
            </span>
          )}
          <button
            type="button"
            onClick={copyNumber}
            title="Copia il codice"
            className="inline-flex h-[30px] max-w-full items-center gap-1.5 rounded-[9px] bg-surface-2 px-2.5 font-mono text-[13px] text-ink-2 transition hover:brightness-95"
          >
            <span className="truncate">{item.number}</span>
            <span className="shrink-0 font-sans text-xs text-muted">{copied ? "Copiato" : "Copia"}</span>
          </button>
        </div>
      </div>

      {estimated && (
        <section aria-label="Arrivo previsto" className="flex items-center gap-3.5 rounded-[22px] bg-accent px-5 py-[18px] text-on-accent">
          <CalendarIcon className="size-[30px] shrink-0" />
          <div>
            <p className="text-[13px] font-semibold opacity-90">Arrivo previsto</p>
            <p className="mt-0.5 text-[22px] font-extrabold tracking-[-0.02em] first-letter:uppercase">{estimated.long}</p>
          </div>
        </section>
      )}

      {deliveredOn && (
        <section aria-label="Consegnato" className="flex items-center gap-3.5 rounded-[22px] bg-tone-green-soft px-5 py-[18px] text-tone-green">
          <CheckCircleIcon className="size-[30px] shrink-0" />
          <div>
            <p className="text-[13px] font-semibold">Consegnato</p>
            <p className="mt-0.5 text-[22px] font-extrabold tracking-[-0.02em]">{deliveredOn}</p>
          </div>
        </section>
      )}

      <ol aria-label="Avanzamento" className="grid grid-cols-4 gap-1.5 px-0.5 pt-1">
        {progressSteps.map((label, index) => (
          <li key={label} className="flex flex-col gap-2" aria-current={index === currentStep ? "step" : undefined}>
            <span className={`h-1.5 rounded-full ${index <= currentStep ? "bg-accent" : "bg-faint"}`} />
            <span
              className={`text-xs leading-tight ${index === currentStep ? "font-bold text-ink" : "font-medium text-muted"}`}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      <dl className="grid grid-cols-2 gap-2.5">
        {origin && destination && (
          <div className="col-span-2 rounded-[18px] border border-line bg-surface px-4 py-3.5">
            <dt className="text-xs text-muted">Percorso</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">
              <span>{origin}</span>
              <span aria-hidden className="text-accent-ink">
                →
              </span>
              <span className="sr-only">verso</span>
              <span>{destination}</span>
            </dd>
          </div>
        )}
        {result?.daysInTransit && (
          <div className="rounded-[18px] border border-line bg-surface px-4 py-3.5">
            <dt className="text-xs text-muted">In viaggio da</dt>
            <dd className="mt-1 text-[15px] font-semibold text-ink">
              {result.daysInTransit === 1 ? "1 giorno" : `${result.daysInTransit} giorni`}
            </dd>
          </div>
        )}
        <div className={`rounded-[18px] border border-line bg-surface px-4 py-3.5 ${result?.daysInTransit ? "" : "col-span-2"}`}>
          <dt className="text-xs text-muted">Aggiornato</dt>
          <dd className="mt-1 text-[15px] font-semibold text-ink first-letter:uppercase">{formatRelativeTime(item.updatedAt)}</dd>
        </div>
      </dl>

      {confirmDelete ? (
        <ConfirmInline
          question="Eliminare questo pacco?"
          confirmLabel="Elimina"
          onConfirm={onDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : (
        <div className="flex gap-2">
          <CardAction label="Rinomina" onClick={() => setRenaming(true)} />
          <CardAction label={isArchived ? "Ripristina" : "Archivia"} onClick={() => onArchiveChange(!isArchived)} />
          <CardAction label="Elimina" danger onClick={() => setConfirmDelete(true)} />
        </div>
      )}

      <section aria-labelledby="updates-title" className="flex flex-col gap-4 rounded-[22px] border border-line bg-surface px-[18px] pt-[18px] pb-1">
        <div className="flex items-center justify-between gap-2">
          <h2 id="updates-title" className="text-[17px] font-bold text-ink">
            Aggiornamenti {events.length > 0 && <span className="font-medium text-muted">{events.length}</span>}
          </h2>
          {(hasTranslatedText || showOriginal) && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-muted">
              Testo originale
              <input
                type="checkbox"
                role="switch"
                checked={showOriginal}
                onChange={(event) => onShowOriginalChange(event.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className="relative h-6 w-10 rounded-full bg-line-strong transition peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
              />
            </label>
          )}
        </div>

        {translationUnavailable && !showOriginal && events.length > 0 ? (
          <p className="-mt-1.5 text-xs text-muted">Traduzione non disponibile: mostro il testo originale.</p>
        ) : (
          hasTranslatedText &&
          !showOriginal && <p className="-mt-1.5 text-xs text-muted">Tradotto con DeepL</p>
        )}

        {events.length > 0 ? (
          <Timeline events={events} showCarrier={(result?.carrierNames.length ?? 0) > 1} getDescription={getDescription} />
        ) : (
          <p className="pb-4 text-sm leading-relaxed text-muted">
            Il corriere non ha ancora pubblicato aggiornamenti. 17TRACK continua a controllare: usa &ldquo;Aggiorna
            tutti&rdquo; tra qualche minuto, non consuma quota.
          </p>
        )}
      </section>
    </article>
  );
}
