"use client";

import { useState } from "react";

import { ConfirmInline } from "@/components/Feedback";
import { CalendarIcon, MoreIcon } from "@/components/Icons";
import { NameEditor } from "@/components/NameEditor";
import { StatusBadge, StatusTile } from "@/components/StatusBadge";
import { formatEstimatedDelivery, formatRelativeTime, formatShortDate } from "@/lib/formatters";
import { type StoredPackage, displayName } from "@/lib/packageStore";
import type { TrackingLanguage } from "@/lib/translationTypes";

interface PackageCardProps {
  item: StoredPackage;
  language: TrackingLanguage;
  getDescription: (text: string) => string;
  onOpen: () => void;
  onRename: (name: string) => void;
  onArchiveChange: (archived: boolean) => void;
  onDelete: () => void;
  onEditingChange: (editing: boolean) => void;
}

type CardMode = "idle" | "actions" | "renaming" | "confirmDelete";

export function PackageCard({
  item,
  language,
  getDescription,
  onOpen,
  onRename,
  onArchiveChange,
  onDelete,
  onEditingChange,
}: PackageCardProps) {
  const [mode, setMode] = useState<CardMode>("idle");
  const isArchived = item.archivedAt !== null;
  const isDelivered = item.status === "Delivered";
  const name = displayName(item);
  const estimated =
    !isArchived && !isDelivered && item.estimatedDelivery ? formatEstimatedDelivery(item.estimatedDelivery) : null;
  const deliveredOn = isDelivered ? formatShortDate(item.deliveredAt) : null;
  const hasEvents = (item.result?.events.length ?? 0) > 0 || item.lastEvent !== null;
  const meta = [item.carrierName, item.name ? item.number : null].filter(Boolean).join(" · ");

  const changeMode = (next: CardMode) => {
    setMode(next);
    onEditingChange(next === "renaming");
  };

  return (
    <li className="relative rounded-[20px] border border-line bg-surface transition hover:border-line-strong">
      <div className="flex gap-3 py-3.5 pr-2 pl-3.5">
        <StatusTile status={item.status} />

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-start gap-1">
            {mode === "renaming" ? (
              <div className="min-w-0 flex-1 pr-1.5">
                <NameEditor initialName={item.name ?? ""} onSave={onRename} onClose={() => changeMode("idle")} />
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpen}
                className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className={`block truncate text-base font-bold tracking-[-0.01em] text-ink ${item.name ? "" : "font-mono"}`}>
                  {name}
                </span>
                {meta && <span className="mt-0.5 block truncate text-xs text-muted">{meta}</span>}
                {/* Il tap su tutta la card apre il dettaglio: l'area cliccabile copre anche le righe sotto. */}
                <span className="absolute inset-0" aria-hidden />
              </button>
            )}
            {mode !== "renaming" && (
              <button
                type="button"
                onClick={() => changeMode(mode === "idle" ? "actions" : "idle")}
                aria-expanded={mode !== "idle"}
                aria-label={`Azioni per ${name}`}
                className={`relative z-10 -mt-1.5 flex size-9 shrink-0 items-center justify-center rounded-full transition ${
                  mode === "idle" ? "text-muted hover:bg-surface-2 hover:text-ink" : "bg-surface-2 text-ink"
                }`}
              >
                <MoreIcon className="size-[18px]" />
              </button>
            )}
          </div>

          {item.lastEvent && !isArchived && (
            <p className="line-clamp-2 pr-2 text-sm leading-snug text-ink-2">{getDescription(item.lastEvent.description)}</p>
          )}

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 pr-1.5">
            {isArchived && deliveredOn ? (
              <span className="inline-flex h-6 items-center rounded-full bg-tone-green-soft px-2.5 text-xs font-semibold text-tone-green">
                Consegnato il {deliveredOn}
              </span>
            ) : (
              <StatusBadge status={item.status} hasEvents={hasEvents} language={language} size="sm" />
            )}
            {estimated && (
              <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 text-xs font-bold text-accent-ink">
                <CalendarIcon className="size-[13px]" />
                {estimated.short}
              </span>
            )}
            <span className="ml-auto text-xs text-muted">{formatRelativeTime(item.updatedAt)}</span>
          </div>

          {mode === "actions" && (
            <div className="relative z-10 mt-1.5 flex gap-2 pr-1.5">
              {!isArchived && <CardAction label="Rinomina" onClick={() => changeMode("renaming")} />}
              <CardAction
                label={isArchived ? "Ripristina" : "Archivia"}
                onClick={() => {
                  changeMode("idle");
                  onArchiveChange(!isArchived);
                }}
              />
              <CardAction label="Elimina" danger onClick={() => changeMode("confirmDelete")} />
            </div>
          )}

          {mode === "confirmDelete" && (
            <div className="relative z-10 mt-1.5 pr-1.5">
              <ConfirmInline
                question="Eliminare questo pacco?"
                confirmLabel="Elimina"
                onConfirm={onDelete}
                onCancel={() => changeMode("idle")}
              />
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export function CardAction({ label, onClick, danger = false }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 flex-1 rounded-xl border border-line bg-surface text-sm font-semibold transition hover:bg-surface-2 ${
        danger ? "text-danger" : "text-ink"
      }`}
    >
      {label}
    </button>
  );
}
