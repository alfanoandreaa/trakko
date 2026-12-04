"use client";

import { useState } from "react";

import { ConfirmInline } from "@/components/Feedback";
import { MoreIcon } from "@/components/Icons";
import { NameEditor } from "@/components/NameEditor";
import { StatusBadge } from "@/components/StatusBadge";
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
  const name = displayName(item);
  const estimated =
    !isArchived && item.status !== "Delivered" && item.estimatedDelivery
      ? formatEstimatedDelivery(item.estimatedDelivery)
      : null;
  const deliveredOn = item.status === "Delivered" ? formatShortDate(item.deliveredAt) : null;
  const hasEvents = (item.result?.events.length ?? 0) > 0 || item.lastEvent !== null;

  const changeMode = (next: CardMode) => {
    setMode(next);
    onEditingChange(next === "renaming");
  };

  const subtitle = [item.name ? item.number : null, item.carrierName].filter(Boolean).join(" · ");

  return (
    <li className="rounded-2xl border border-zinc-200 bg-white shadow-sm transition dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-start gap-1">
        {mode === "renaming" ? (
          <div className="min-w-0 flex-1 p-3">
            <NameEditor
              initialName={item.name ?? ""}
              onSave={onRename}
              onClose={() => changeMode("idle")}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="min-w-0 flex-1 rounded-2xl p-4 pr-1 text-left transition hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 dark:hover:bg-zinc-800/50"
          >
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className={`block truncate font-semibold text-zinc-900 dark:text-zinc-50 ${item.name ? "" : "font-mono text-sm"}`}>
                  {name}
                </span>
                {subtitle && (
                  <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</span>
                )}
              </span>
              <StatusBadge status={item.status} hasEvents={hasEvents} language={language} size="sm" />
            </span>
            {item.lastEvent && (
              <span className="mt-2 line-clamp-2 block text-sm text-zinc-700 dark:text-zinc-300">
                {getDescription(item.lastEvent.description)}
              </span>
            )}
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              {estimated && (
                <span className="font-medium text-orange-600 dark:text-orange-400">Arrivo: {estimated.short}</span>
              )}
              {deliveredOn && (
                <span className="font-medium text-emerald-700 dark:text-emerald-400">Consegnato il {deliveredOn}</span>
              )}
              <span>Aggiornato {formatRelativeTime(item.updatedAt)}</span>
            </span>
          </button>
        )}
        {mode !== "renaming" && (
          <button
            type="button"
            onClick={() => changeMode(mode === "idle" ? "actions" : "idle")}
            aria-expanded={mode !== "idle"}
            aria-label={`Azioni per ${name}`}
            className="m-2 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <MoreIcon />
          </button>
        )}
      </div>

      {mode === "actions" && (
        <div className="flex flex-wrap gap-2 border-t border-zinc-100 px-3 py-2.5 dark:border-zinc-800">
          {!isArchived && <ActionButton label="Rinomina" onClick={() => changeMode("renaming")} />}
          <ActionButton
            label={isArchived ? "Ripristina" : "Archivia"}
            onClick={() => {
              changeMode("idle");
              onArchiveChange(!isArchived);
            }}
          />
          <ActionButton label="Elimina" tone="danger" onClick={() => changeMode("confirmDelete")} />
        </div>
      )}

      {mode === "confirmDelete" && (
        <div className="border-t border-zinc-100 p-2 dark:border-zinc-800">
          <ConfirmInline
            question={`Eliminare ${name}?`}
            confirmLabel="Elimina"
            onConfirm={onDelete}
            onCancel={() => changeMode("idle")}
          />
        </div>
      )}
    </li>
  );
}

export function ActionButton({
  label,
  onClick,
  tone = "default",
}: {
  label: string;
  onClick: () => void;
  tone?: "default" | "danger";
}) {
  const toneClass =
    tone === "danger"
      ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
      : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-medium transition dark:border-zinc-700 ${toneClass}`}
    >
      {label}
    </button>
  );
}
