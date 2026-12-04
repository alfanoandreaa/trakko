import "server-only";

import type {
  ApiAcceptedItem,
  ApiAddress,
  ApiEnvelope,
  ApiEvent,
  ApiRejectedItem,
  MainStatus,
} from "./seventeenTrackTypes";
import { TrackError, mapApiErrorCode } from "./trackErrors";
import type { RefreshItem, TrackEvent, TrackPlace, TrackResult } from "./trackTypes";

const baseUrl = "https://api.17track.net/track/v2.4";
const requestTimeoutMs = 10_000;

const errorAlreadyRegistered = -18019901;
const errorNoInfoYet = -18019909;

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

function getApiKey(): string {
  const key = process.env.SEC_KEY_17TRACK?.trim();
  if (!key) {
    throw new TrackError("MISSING_KEY");
  }
  return key;
}

async function callApi(endpoint: "register" | "gettrackinfo", body: unknown): Promise<ApiEnvelope> {
  const apiKey = getApiKey();
  let response: Response;

  try {
    response = await fetch(`${baseUrl}/${endpoint}`, {
      method: "POST",
      headers: {
        "17token": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
  } catch {
    // Non loggare mai l'errore completo: potrebbe contenere header della richiesta.
    console.error(`[trakko] ${endpoint}: errore di rete verso 17TRACK`);
    throw new TrackError("NETWORK");
  }

  if (response.status === 401) throw new TrackError("INVALID_KEY");
  if (response.status === 429) throw new TrackError("RATE_LIMIT");
  if (!response.ok) {
    console.error(`[trakko] ${endpoint}: HTTP ${response.status} da 17TRACK`);
    throw new TrackError("UPSTREAM");
  }

  let envelope: unknown;
  try {
    envelope = await response.json();
  } catch {
    throw new TrackError("UPSTREAM");
  }

  if (!isEnvelope(envelope)) {
    throw new TrackError("UPSTREAM");
  }

  if (envelope.code !== 0) {
    console.error(`[trakko] ${endpoint}: codice 17TRACK ${envelope.code}`);
    throw new TrackError(mapApiErrorCode(envelope.code));
  }

  return envelope;
}

function isEnvelope(value: unknown): value is ApiEnvelope {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof (value as { code: unknown }).code === "number"
  );
}

function findRejection(envelope: ApiEnvelope, number: string): ApiRejectedItem | undefined {
  // Inviamo un solo numero per richiesta: se il formato restituito differisce, usa il primo.
  const rejected = envelope.data?.rejected ?? [];
  return rejected.find((item) => item.number?.toUpperCase() === number) ?? rejected[0];
}

/**
 * Registra il numero con rilevamento automatico del corriere.
 * Se è già registrato non fa nulla (e non consuma quota).
 */
export async function registerNumber(number: string): Promise<void> {
  const envelope = await callApi("register", [{ number, auto_detection: true }]);
  const rejection = findRejection(envelope, number);
  if (!rejection) return;

  const errorCode = rejection.error?.code ?? 0;
  if (errorCode === errorAlreadyRegistered) return;

  console.error(`[trakko] register: numero rifiutato con codice ${errorCode}`);
  throw new TrackError(mapApiErrorCode(errorCode));
}

export interface TrackInfoOutcome {
  /** true se 17TRACK non ha ancora dati: il client deve riprovare. */
  pending: boolean;
  result: TrackResult | null;
}

export async function getTrackInfo(number: string): Promise<TrackInfoOutcome> {
  const envelope = await callApi("gettrackinfo", [{ number }]);
  const outcome = outcomeForNumber(envelope, number, true);
  if (outcome instanceof TrackError) throw outcome;
  return outcome;
}

/**
 * Legge più codici con una sola chiamata a /gettrackinfo (solo lettura: non registra
 * nulla e non consuma quota). Gli errori dei singoli codici non fanno fallire gli altri.
 */
export async function getTrackInfoBatch(numbers: string[]): Promise<RefreshItem[]> {
  if (numbers.length === 0) return [];
  const envelope = await callApi(
    "gettrackinfo",
    numbers.map((number) => ({ number })),
  );
  return numbers.map((number): RefreshItem => {
    const outcome = outcomeForNumber(envelope, number, false);
    if (outcome instanceof TrackError) {
      return { number, ok: false, code: outcome.code };
    }
    return { number, ok: true, pending: outcome.pending, result: outcome.result };
  });
}

/**
 * Estrae l'esito di un numero dalla risposta. Con `single` true (un solo numero inviato)
 * accetta anche voci con il numero scritto in modo diverso, come faceva la versione precedente.
 */
function outcomeForNumber(envelope: ApiEnvelope, number: string, single: boolean): TrackInfoOutcome | TrackError {
  const allAccepted = envelope.data?.accepted ?? [];
  const matchingItems = allAccepted.filter((item) => item.number?.toUpperCase() === number);
  const acceptedItems = matchingItems.length > 0 || !single ? matchingItems : allAccepted;

  if (acceptedItems.length === 0) {
    const rejected = envelope.data?.rejected ?? [];
    const rejection =
      rejected.find((item) => item.number?.toUpperCase() === number) ?? (single ? rejected[0] : undefined);
    const errorCode = rejection?.error?.code ?? 0;
    if (errorCode === errorNoInfoYet) {
      return { pending: true, result: null };
    }
    return new TrackError(rejection ? mapApiErrorCode(errorCode) : "NOT_FOUND");
  }

  // Se il numero corrisponde a più corrieri, scegli quello con più eventi.
  const bestItem = acceptedItems.reduce((best, item) =>
    countEvents(item) > countEvents(best) ? item : best,
  );

  const result = normalizeItem(bestItem);
  const pending = result.status === "NotFound" && result.events.length === 0;
  return { pending, result };
}

function countEvents(item: ApiAcceptedItem): number {
  return (item.track_info?.tracking?.providers ?? []).reduce(
    (total, provider) => total + (provider.events?.length ?? 0),
    0,
  );
}

function normalizeItem(item: ApiAcceptedItem): TrackResult {
  const info = item.track_info;
  const providers = info?.tracking?.providers ?? [];
  const rawStatus = info?.latest_status?.status;
  const status: MainStatus = rawStatus && mainStatuses.includes(rawStatus) ? rawStatus : "NotFound";

  const carrierNames = uniqueStrings(providers.map((provider) => provider.provider?.name));

  const events: TrackEvent[] = [];
  const seenEvents = new Set<string>();
  for (const provider of providers) {
    const providerName = cleanString(provider.provider?.name);
    for (const event of provider.events ?? []) {
      const normalized = normalizeEvent(event, providerName);
      if (!normalized) continue;
      const dedupeKey = `${normalized.timeIso ?? normalized.rawDate}|${normalized.description}`;
      if (seenEvents.has(dedupeKey)) continue;
      seenEvents.add(dedupeKey);
      events.push(normalized);
    }
  }
  events.sort((a, b) => eventTimestamp(b) - eventTimestamp(a));
  events.forEach((event, index) => {
    event.id = `${index}-${event.timeIso ?? event.rawDate ?? "x"}`;
  });

  const estimated = info?.time_metrics?.estimated_delivery_date;
  const estimatedFrom = cleanString(estimated?.from);
  const estimatedTo = cleanString(estimated?.to);
  const daysInTransit = info?.time_metrics?.days_of_transit;

  const lastSync = providers
    .map((provider) => cleanString(provider.latest_sync_time))
    .filter((value): value is string => value !== null)
    .sort()
    .at(-1);

  return {
    number: item.number,
    carrierCode: typeof item.carrier === "number" && item.carrier > 0 ? item.carrier : null,
    carrierNames,
    status,
    subStatus: cleanString(info?.latest_status?.sub_status),
    origin: normalizePlace(info?.shipping_info?.shipper_address),
    destination: normalizePlace(info?.shipping_info?.recipient_address),
    estimatedDelivery:
      estimatedFrom || estimatedTo ? { from: estimatedFrom, to: estimatedTo } : null,
    daysInTransit: typeof daysInTransit === "number" && daysInTransit > 0 ? daysInTransit : null,
    events,
    lastSync: lastSync ?? null,
  };
}

function normalizeEvent(event: ApiEvent, carrierName: string | null): TrackEvent | null {
  const description = cleanString(event.description);
  if (!description) return null;

  const address = event.address;
  const fallbackLocation = uniqueStrings([address?.city, address?.state, address?.country]).join(", ");

  return {
    id: "",
    timeIso: cleanString(event.time_iso) ?? cleanString(event.time_utc),
    rawDate: cleanString(event.time_raw?.date),
    rawTime: cleanString(event.time_raw?.time),
    description,
    location: cleanString(event.location) ?? (fallbackLocation || null),
    carrierName,
  };
}

function eventTimestamp(event: TrackEvent): number {
  const source = event.timeIso ?? (event.rawDate ? `${event.rawDate}T${event.rawTime ?? "00:00"}` : null);
  if (!source) return 0;
  const parsed = Date.parse(source);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function normalizePlace(address: ApiAddress | null | undefined): TrackPlace | null {
  const country = cleanString(address?.country);
  const city = cleanString(address?.city);
  if (!country && !city) return null;
  return { country, city };
}

function cleanString(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function uniqueStrings(values: (string | null | undefined)[]): string[] {
  const result: string[] = [];
  for (const value of values) {
    const cleaned = cleanString(value);
    if (cleaned && !result.includes(cleaned)) result.push(cleaned);
  }
  return result;
}
