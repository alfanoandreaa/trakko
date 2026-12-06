"use client";

import { useState } from "react";

import { ConfirmInline } from "@/components/Feedback";
import { RefreshIcon, Spinner } from "@/components/Icons";
import { GlassButton, GlassTabs } from "@/components/liquid-glass";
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

  if (active.length === 0 && archived.length === 0) return <FirstRunEmptyState />;

  return (
    <section aria-labelledby="collection-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="collection-title" className="text-xl font-bold tracking-[-0.02em] text-ink">
          I miei pacchi
        </h2>
        {tab === "active" && active.length > 0 && (
          <GlassButton
            onClick={props.onRefreshAll}
            disabled={isRefreshing}
            material="tinted"
            icon={isRefreshing ? <Spinner /> : <RefreshIcon />}
            iconPosition="start"
            className="bg-accent-soft px-4 text-accent-ink"
          >
            {isRefreshing ? "Aggiorno…" : "Aggiorna tutti"}
          </GlassButton>
        )}
        {tab === "archived" && archived.length > 0 && !confirmClear && (
          <GlassButton
            onClick={() => setConfirmClear(true)}
            material="tinted"
            className="bg-tone-red-soft px-4 text-danger"
          >
            Svuota archivio
          </GlassButton>
        )}
      </div>

      <GlassTabs<CollectionTab>
        aria-label="Filtra pacchi"
        size="lg"
        value={tab}
        onValueChange={(next) => {
          setConfirmClear(false);
          onTabChange(next);
        }}
        options={[
          { value: "active", label: <TabLabel label="In corso" count={active.length} /> },
          { value: "archived", label: <TabLabel label="Archiviati" count={archived.length} /> },
        ]}
        highlightClassName="bg-surface dark:bg-line-strong"
        className="grid w-full grid-cols-2"
      />

      {tab === "active" && lastRefreshAt && active.length > 0 && (
        <p className="-mt-0.5 ml-0.5 text-xs text-muted">Aggiornati {formatRelativeTime(lastRefreshAt)}</p>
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

      <div role="region" aria-label={tab === "active" ? "In corso" : "Archiviati"}>
        {items.length === 0 ? (
          <p className="rounded-[20px] border-[1.5px] border-dashed border-line-strong px-5 py-8 text-center text-sm leading-relaxed text-muted">
            {tab === "active"
              ? "Nessun pacco in corso. Traccia un codice per aggiungerlo qui."
              : "L'archivio è vuoto. I pacchi consegnati finiscono qui in automatico."}
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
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

function TabLabel({ label, count }: { label: string; count: number }) {
  return (
    <>
      {label} <span className="font-medium tabular-nums opacity-70">{count}</span>
    </>
  );
}

const firstRunSteps = [
  "Incolla il codice e tocca Traccia",
  "Dagli un nome, tipo “Cuffie”",
  "Quando arriva, passa da solo in archivio",
];

function FirstRunEmptyState() {
  return (
    <section
      aria-labelledby="empty-title"
      className="mt-2.5 flex flex-col items-center gap-[18px] rounded-3xl border-[1.5px] border-dashed border-line-strong px-[22px] py-7 text-center"
    >
      <svg viewBox="0 0 120 64" className="h-20 w-[150px]" aria-hidden>
        <path
          d="M14 46 C 34 46, 34 18, 60 18 S 86 46, 104 46"
          className="stroke-line-strong"
          strokeWidth={3}
          strokeDasharray="2 8"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="14" cy="46" r="7" className="fill-surface stroke-muted" strokeWidth={3} />
        <circle cx="104" cy="46" r="9" className="fill-accent" />
        <circle cx="104" cy="46" r="3.5" className="fill-logo-glyph" />
      </svg>
      <div className="flex flex-col gap-1.5">
        <h2 id="empty-title" className="text-[19px] font-bold tracking-[-0.02em] text-ink">
          Nessun pacco, per ora
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          Ogni codice che tracci finisce in &ldquo;I miei pacchi&rdquo; e resta salvato su questo dispositivo.
        </p>
      </div>
      <ol className="flex w-full flex-col gap-2 text-left">
        {firstRunSteps.map((step, index) => (
          <li key={step} className="flex items-center gap-3 rounded-2xl bg-surface px-3.5 py-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-extrabold text-accent-ink">
              {index + 1}
            </span>
            <span className="text-sm leading-snug text-ink">{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
