"use client";

import { useState } from "react";

import { ConfirmInline } from "@/components/Feedback";
import { RefreshIcon, Spinner } from "@/components/Icons";
import { PackageCard } from "@/components/PackageCard";
import { formatRelativeTime } from "@/lib/formatters";
import type { StoredPackage } from "@/lib/packageStore";
import type { TrackingLanguage } from "@/lib/translationTypes";

export type CollectionTab = "active" | "archived";

interface PackageCollectionProps {
  tab: CollectionTab;
  onTabChange: (tab: CollectionTab) => void;
  active: StoredPackage[];
  archived: StoredPackage[];
  language: TrackingLanguage;
  getDescription: (text: string) => string;
  isRefreshing: boolean;
  lastRefreshAt: number | null;
  onRefreshAll: () => void;
  onOpen: (number: string) => void;
  onRename: (number: string, name: string) => void;
  onArchiveChange: (number: string, archived: boolean) => void;
  onDelete: (number: string) => void;
  onClearArchive: () => void;
  onEditingChange: (editing: boolean) => void;
}

export function PackageCollection(props: PackageCollectionProps) {
  const { tab, onTabChange, active, archived, isRefreshing, lastRefreshAt } = props;
  const [confirmClear, setConfirmClear] = useState(false);
  const items = tab === "active" ? active : archived;

  if (active.length === 0 && archived.length === 0) return null;

  return (
    <section aria-labelledby="collection-title" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="collection-title" className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          I miei pacchi
        </h2>
        {tab === "active" && active.length > 0 && (
          <button
            type="button"
            onClick={props.onRefreshAll}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-orange-600 transition hover:bg-orange-50 disabled:opacity-60 dark:text-orange-400 dark:hover:bg-orange-950/40"
          >
            {isRefreshing ? <Spinner className="size-4" /> : <RefreshIcon />}
            {isRefreshing ? "Aggiorno…" : "Aggiorna tutti"}
          </button>
        )}
        {tab === "archived" && archived.length > 0 && !confirmClear && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            Svuota archivio
          </button>
        )}
      </div>

      <div role="tablist" aria-label="Filtra pacchi" className="grid grid-cols-2 gap-1 rounded-full bg-zinc-200/70 p-1 dark:bg-zinc-800">
        <TabButton selected={tab === "active"} onClick={() => onTabChange("active")} label="In corso" count={active.length} />
        <TabButton
          selected={tab === "archived"}
          onClick={() => {
            setConfirmClear(false);
            onTabChange("archived");
          }}
          label="Archiviati"
          count={archived.length}
        />
      </div>

      {tab === "active" && lastRefreshAt && active.length > 0 && (
        <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">Ultimo aggiornamento {formatRelativeTime(lastRefreshAt)}</p>
      )}

      {tab === "archived" && confirmClear && (
        <ConfirmInline
          question={`Eliminare tutti i ${archived.length} pacchi archiviati?`}
          confirmLabel="Svuota"
          onConfirm={() => {
            props.onClearArchive();
            setConfirmClear(false);
          }}
          onCancel={() => setConfirmClear(false)}
        />
      )}

      <div role="tabpanel" aria-label={tab === "active" ? "In corso" : "Archiviati"}>
        {items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            {tab === "active"
              ? "Nessun pacco in corso. Traccia un codice per aggiungerlo qui."
              : "L'archivio è vuoto. I pacchi consegnati finiscono qui in automatico."}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <PackageCard
                key={item.number}
                item={item}
                language={props.language}
                getDescription={props.getDescription}
                onOpen={() => props.onOpen(item.number)}
                onRename={(name) => props.onRename(item.number, name)}
                onArchiveChange={(value) => props.onArchiveChange(item.number, value)}
                onDelete={() => props.onDelete(item.number)}
                onEditingChange={props.onEditingChange}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function TabButton({ selected, onClick, label, count }: { selected: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`rounded-full px-3 py-2 text-sm font-semibold transition ${
        selected
          ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50"
          : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      }`}
    >
      {label}
      <span className="ml-1.5 text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">{count}</span>
    </button>
  );
}
