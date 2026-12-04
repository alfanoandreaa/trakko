import { createStorageStore, safeJsonParse } from "./storageStore";
import type { MainStatus, RefreshItem, TrackEvent, TrackResult } from "./trackTypes";

// --- Schema salvato in localStorage (versionato) ---

export const packagesStorageKey = "trakko-packages";
/** Chiave della vecchia cronologia "Ricerche recenti": migrata al primo avvio e poi rimossa. */
export const legacyHistoryKey = "trakko-history";

export const MAX_PACKAGE_NAME_LENGTH = 40;
const maxPackages = 100;
const maxStoredEvents = 100;

export interface PackageLastEvent {
  description: string;
  location: string | null;
  timeIso: string | null;
  rawDate: string | null;
  rawTime: string | null;
}

export interface StoredPackage {
  number: string;
  /** Nome scelto dall'utente (es. "Cuffie"), null se non impostato. */
  name: string | null;
  carrierName: string | null;
  status: MainStatus | null;
  subStatus: string | null;
  lastEvent: PackageLastEvent | null;
  estimatedDelivery: { from: string | null; to: string | null } | null;
  /** Data della consegna presa dall'evento di 17TRACK (ISO o "YYYY-MM-DD"). */
  deliveredAt: string | null;
  addedAt: number;
  /** Ultima volta che abbiamo ricevuto dati da 17TRACK per questo pacco. */
  updatedAt: number;
  /** Momento dell'ultimo evento del corriere: usato per ordinare la raccolta. */
  lastEventAt: number | null;
  archivedAt: number | null;
  /** Ultimo risultato completo, per aprire il dettaglio senza rifare la richiesta. */
  result: TrackResult | null;
}

export interface PackageCollection {
  version: 1;
  packages: StoredPackage[];
  lastRefreshAt: number | null;
}

export const emptyCollection: PackageCollection = { version: 1, packages: [], lastRefreshAt: null };

// --- Lettura e validazione ---

const mainStatuses: readonly MainStatus[] = [
  "NotFound",
  "InfoReceived",
  "InTransit",
  "Expired",
  "AvailableForPickup",
  "OutForDelivery",
  "DeliveryFailure",
  "Delivered",
  "Exception",
];

function isMainStatus(value: unknown): value is MainStatus {
  return typeof value === "string" && (mainStatuses as readonly string[]).includes(value);
}

function isStoredPackage(value: unknown): value is StoredPackage {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.number === "string" &&
    typeof item.addedAt === "number" &&
    typeof item.updatedAt === "number" &&
    (item.status === null || isMainStatus(item.status)) &&
    (item.archivedAt === null || typeof item.archivedAt === "number")
  );
}

export function parseCollection(raw: string | null): PackageCollection {
  const value = safeJsonParse(raw);
  if (typeof value !== "object" || value === null) return emptyCollection;
  const stored = value as Partial<PackageCollection>;
  if (stored.version !== 1 || !Array.isArray(stored.packages)) return emptyCollection;
  return {
    version: 1,
    packages: stored.packages.filter(isStoredPackage),
    lastRefreshAt: typeof stored.lastRefreshAt === "number" ? stored.lastRefreshAt : null,
  };
}

interface LegacyHistoryEntry {
  number: string;
  carrierName?: string | null;
  status?: MainStatus | null;
  searchedAt: number;
}

function isLegacyEntry(value: unknown): value is LegacyHistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.number === "string" && typeof entry.searchedAt === "number";
}

/** Converte la vecchia cronologia nel nuovo formato. I pacchi già consegnati finiscono in archivio. */
export function migrateLegacyHistory(raw: string | null): PackageCollection {
  const value = safeJsonParse(raw);
  if (!Array.isArray(value)) return emptyCollection;
  const packages = value.filter(isLegacyEntry).map((entry): StoredPackage => {
    const status = isMainStatus(entry.status) ? entry.status : null;
    return {
      number: entry.number,
      name: null,
      carrierName: typeof entry.carrierName === "string" ? entry.carrierName : null,
      status,
      subStatus: null,
      lastEvent: null,
      estimatedDelivery: null,
      deliveredAt: null,
      addedAt: entry.searchedAt,
      updatedAt: entry.searchedAt,
      lastEventAt: null,
      archivedAt: status === "Delivered" ? entry.searchedAt : null,
      result: null,
    };
  });
  return { version: 1, packages, lastRefreshAt: null };
}

function runMigration() {
  const legacyRaw = window.localStorage.getItem(legacyHistoryKey);
  if (legacyRaw === null) return;
  if (window.localStorage.getItem(packagesStorageKey) === null) {
    const migrated = migrateLegacyHistory(legacyRaw);
    window.localStorage.setItem(packagesStorageKey, JSON.stringify(migrated));
  }
  window.localStorage.removeItem(legacyHistoryKey);
}

export const packageStore = createStorageStore<PackageCollection>({
  key: packagesStorageKey,
  fallback: emptyCollection,
  parse: parseCollection,
  serialize: (collection) => JSON.stringify(collection),
  migrate: runMigration,
});

// --- Operazioni pure (testabili) ---

export interface CollectionChange {
  collection: PackageCollection;
  /** Pacchi appena passati a "Consegnato" e spostati in archivio. */
  newlyArchived: StoredPackage[];
}

export function displayName(item: Pick<StoredPackage, "name" | "number">): string {
  return item.name ?? item.number;
}

export function eventTimestamp(event: Pick<TrackEvent, "timeIso" | "rawDate" | "rawTime">): number | null {
  const source = event.timeIso ?? (event.rawDate ? `${event.rawDate}T${event.rawTime ?? "00:00"}` : null);
  if (!source) return null;
  const parsed = Date.parse(source);
  return Number.isNaN(parsed) ? null : parsed;
}

function trimResult(result: TrackResult): TrackResult {
  return result.events.length > maxStoredEvents
    ? { ...result, events: result.events.slice(0, maxStoredEvents) }
    : result;
}

/** Applica un nuovo risultato a un pacco (esistente o nuovo). */
function mergeResult(
  existing: StoredPackage | undefined,
  number: string,
  result: TrackResult | null,
  now: number,
): { item: StoredPackage; justArchived: boolean } {
  const base: StoredPackage = existing ?? {
    number,
    name: null,
    carrierName: null,
    status: null,
    subStatus: null,
    lastEvent: null,
    estimatedDelivery: null,
    deliveredAt: null,
    addedAt: now,
    updatedAt: now,
    lastEventAt: null,
    archivedAt: null,
    result: null,
  };

  if (!result) {
    return { item: { ...base, updatedAt: now }, justArchived: false };
  }

  const latest = result.events[0] ?? null;
  const wasDelivered = existing?.status === "Delivered";
  const isDelivered = result.status === "Delivered";
  // Archivia solo nel passaggio a "Consegnato": un pacco ripristinato a mano resta dov'è.
  const justArchived = isDelivered && !wasDelivered && base.archivedAt === null;

  const item: StoredPackage = {
    ...base,
    carrierName: result.carrierNames[0] ?? base.carrierName,
    status: result.status,
    subStatus: result.subStatus,
    lastEvent: latest
      ? {
          description: latest.description,
          location: latest.location,
          timeIso: latest.timeIso,
          rawDate: latest.rawDate,
          rawTime: latest.rawTime,
        }
      : base.lastEvent,
    estimatedDelivery: result.estimatedDelivery,
    deliveredAt: isDelivered ? (latest?.timeIso ?? latest?.rawDate ?? base.deliveredAt) : null,
    updatedAt: now,
    lastEventAt: latest ? eventTimestamp(latest) : base.lastEventAt,
    archivedAt: justArchived ? now : base.archivedAt,
    result: trimResult(result),
  };
  return { item, justArchived };
}

function capCollection(packages: StoredPackage[]): StoredPackage[] {
  if (packages.length <= maxPackages) return packages;
  // Togli prima gli archiviati più vecchi, poi i pacchi in corso più vecchi.
  const ranked = [...packages].sort((a, b) => {
    if ((a.archivedAt === null) !== (b.archivedAt === null)) return a.archivedAt === null ? -1 : 1;
    return sortKey(b) - sortKey(a);
  });
  const keep = new Set(ranked.slice(0, maxPackages).map((item) => item.number));
  return packages.filter((item) => keep.has(item.number));
}

/** Dopo una ricerca riuscita: aggiunge il pacco alla raccolta o lo aggiorna. */
export function upsertTracked(
  collection: PackageCollection,
  number: string,
  result: TrackResult | null,
  now: number,
): CollectionChange {
  const existing = collection.packages.find((item) => item.number === number);
  const { item, justArchived } = mergeResult(existing, number, result, now);
  const others = collection.packages.filter((other) => other.number !== number);
  return {
    collection: { ...collection, packages: capCollection([item, ...others]) },
    newlyArchived: justArchived ? [item] : [],
  };
}

/** Applica gli esiti di una richiesta "refresh". I pacchi archiviati vengono ignorati. */
export function applyRefreshItems(
  collection: PackageCollection,
  items: RefreshItem[],
  now: number,
): CollectionChange {
  const byNumber = new Map(items.map((item) => [item.number, item]));
  const newlyArchived: StoredPackage[] = [];

  const packages = collection.packages.map((existing) => {
    const outcome = byNumber.get(existing.number);
    if (!outcome || !outcome.ok || existing.archivedAt !== null) return existing;
    const { item, justArchived } = mergeResult(existing, existing.number, outcome.result, now);
    if (justArchived) newlyArchived.push(item);
    return item;
  });

  return { collection: { ...collection, packages, lastRefreshAt: now }, newlyArchived };
}

export function renamePackage(collection: PackageCollection, number: string, rawName: string): PackageCollection {
  const name = rawName.trim().slice(0, MAX_PACKAGE_NAME_LENGTH);
  return {
    ...collection,
    packages: collection.packages.map((item) =>
      item.number === number ? { ...item, name: name.length > 0 ? name : null } : item,
    ),
  };
}

export function setArchived(
  collection: PackageCollection,
  number: string,
  archived: boolean,
  now: number,
): PackageCollection {
  return {
    ...collection,
    packages: collection.packages.map((item) =>
      item.number === number ? { ...item, archivedAt: archived ? now : null } : item,
    ),
  };
}

export function removePackage(collection: PackageCollection, number: string): PackageCollection {
  return { ...collection, packages: collection.packages.filter((item) => item.number !== number) };
}

export function clearArchive(collection: PackageCollection): PackageCollection {
  return { ...collection, packages: collection.packages.filter((item) => item.archivedAt === null) };
}

function sortKey(item: StoredPackage): number {
  return item.lastEventAt ?? item.updatedAt;
}

/** Pacchi in corso, dal più recentemente aggiornato. */
export function activePackages(collection: PackageCollection): StoredPackage[] {
  return collection.packages.filter((item) => item.archivedAt === null).sort((a, b) => sortKey(b) - sortKey(a));
}

/** Pacchi archiviati, dall'ultimo archiviato. */
export function archivedPackages(collection: PackageCollection): StoredPackage[] {
  return collection.packages
    .filter((item) => item.archivedAt !== null)
    .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
}
