// Tipi condivisi tra server e client: il formato "pulito" che la route /api/track restituisce.
import type { MainStatus } from "./seventeenTrackTypes";

export type { MainStatus };

export interface TrackPlace {
  country: string | null;
  city: string | null;
}

export interface TrackEvent {
  id: string;
  timeIso: string | null;
  /** Data e ora così come le riporta il corriere (fuso orario locale dell'evento). */
  rawDate: string | null;
  rawTime: string | null;
  description: string;
  location: string | null;
  carrierName: string | null;
}

export interface TrackResult {
  number: string;
  carrierCode: number | null;
  carrierNames: string[];
  status: MainStatus;
  subStatus: string | null;
  origin: TrackPlace | null;
  destination: TrackPlace | null;
  estimatedDelivery: { from: string | null; to: string | null } | null;
  daysInTransit: number | null;
  events: TrackEvent[];
  lastSync: string | null;
}

export type TrackErrorCode =
  | "INVALID_INPUT"
  | "MISSING_KEY"
  | "INVALID_KEY"
  | "QUOTA_DAILY"
  | "QUOTA_MONTHLY"
  | "RATE_LIMIT"
  | "LOCAL_RATE_LIMIT"
  | "NOT_FOUND"
  | "CARRIER_NOT_DETECTED"
  | "NETWORK"
  | "UPSTREAM";

export type TrackMode = "start" | "poll" | "refresh";

/** Numero massimo di codici per richiesta "refresh" (limite di /gettrackinfo in 17TRACK v2.4). */
export const MAX_REFRESH_NUMBERS = 40;

export interface TrackSuccessResponse {
  ok: true;
  pending: boolean;
  result: TrackResult | null;
}

export interface TrackErrorResponse {
  ok: false;
  error: {
    code: TrackErrorCode;
    message: string;
    retryAfterSeconds?: number;
  };
}

export type TrackApiResponse = TrackSuccessResponse | TrackErrorResponse;

/** Esito di un singolo codice nella modalità "refresh". */
export type RefreshItem =
  | { number: string; ok: true; pending: boolean; result: TrackResult | null }
  | { number: string; ok: false; code: TrackErrorCode };

export interface RefreshSuccessResponse {
  ok: true;
  items: RefreshItem[];
}

export type RefreshApiResponse = RefreshSuccessResponse | TrackErrorResponse;
