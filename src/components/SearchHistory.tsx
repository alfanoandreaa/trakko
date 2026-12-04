"use client";

import { StatusBadge } from "@/components/StatusBadge";
import type { HistoryEntry } from "@/hooks/useSearchHistory";
import { formatRelativeTime } from "@/lib/formatters";

interface SearchHistoryProps {
  entries: HistoryEntry[];
  disabled: boolean;
  onSelect: (number: string) => void;
  onRemove: (number: string) => void;
  onClear: () => void;
}

export function SearchHistory({ entries, disabled, onSelect, onRemove, onClear }: SearchHistoryProps) {
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="history-title">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="history-title" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Ricerche recenti
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="rounded-md px-2 py-1 text-xs font-medium text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          Cancella cronologia
        </button>
      </div>
      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        {entries.map((entry) => (
          <li key={entry.number} className="flex items-center">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelect(entry.number)}
              className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-zinc-800/60"
            >
              <span className="min-w-0">
                <span className="block truncate font-mono text-sm text-zinc-900 dark:text-zinc-100">{entry.number}</span>
                <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {[entry.carrierName, formatRelativeTime(entry.searchedAt)].filter(Boolean).join(" · ")}
                </span>
              </span>
              {entry.status && <StatusBadge status={entry.status} size="sm" />}
            </button>
            <button
              type="button"
              onClick={() => onRemove(entry.number)}
              aria-label={`Rimuovi ${entry.number} dalla cronologia`}
              className="mr-2 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
