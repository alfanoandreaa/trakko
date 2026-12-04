// Tipi delle risposte di 17TRACK API v2.4 (https://api.17track.net/en/doc).
// Tutti i campi che l'API può omettere o restituire come null sono opzionali/nullable.

export type MainStatus =
  | "NotFound"
  | "InfoReceived"
  | "InTransit"
  | "Expired"
  | "AvailableForPickup"
  | "OutForDelivery"
  | "DeliveryFailure"
  | "Delivered"
  | "Exception";

export interface ApiCoordinates {
  longitude?: number | string | null;
  latitude?: number | string | null;
}

export interface ApiAddress {
  country?: string | null;
  state?: string | null;
  postal_code?: string | null;
  city?: string | null;
  street?: string | null;
  coordinates?: ApiCoordinates | null;
}

export interface ApiTimeRaw {
  date?: string | null;
  time?: string | null;
  timezone?: string | null;
}

export interface ApiEvent {
  time_iso?: string | null;
  time_utc?: string | null;
  time_raw?: ApiTimeRaw | null;
  description?: string | null;
  location?: string | null;
  stage?: string | null;
  sub_status?: string | null;
  address?: ApiAddress | null;
}

export interface ApiProvider {
  provider?: {
    key?: number | null;
    name?: string | null;
    alias?: string | null;
    tel?: string | null;
    homepage?: string | null;
    country?: string | null;
  } | null;
  service_type?: string | null;
  latest_sync_status?: string | null;
  latest_sync_time?: string | null;
  events?: ApiEvent[] | null;
}

export interface ApiTrackInfo {
  shipping_info?: {
    shipper_address?: ApiAddress | null;
    recipient_address?: ApiAddress | null;
  } | null;
  latest_status?: {
    status?: MainStatus | null;
    sub_status?: string | null;
    sub_status_descr?: string | null;
  } | null;
  latest_event?: ApiEvent | null;
  time_metrics?: {
    days_after_order?: number | null;
    days_of_transit?: number | null;
    days_of_transit_done?: number | null;
    days_after_last_update?: number | null;
    estimated_delivery_date?: {
      source?: string | null;
      from?: string | null;
      to?: string | null;
    } | null;
  } | null;
  tracking?: {
    providers?: ApiProvider[] | null;
  } | null;
}

export interface ApiAcceptedItem {
  number: string;
  carrier?: number | null;
  tag?: string | null;
  track_info?: ApiTrackInfo | null;
}

export interface ApiRejectedItem {
  number?: string | null;
  carrier?: number | string | null;
  error?: {
    code?: number | null;
    message?: string | null;
  } | null;
}

export interface ApiEnvelope {
  code: number;
  data?: {
    accepted?: ApiAcceptedItem[] | null;
    rejected?: ApiRejectedItem[] | null;
    errors?: { code?: number | null; message?: string | null }[] | null;
  } | null;
}
