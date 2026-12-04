import type { MainStatus, TrackEvent, TrackPlace } from "./trackTypes";
import type { TrackingLanguage } from "./translationTypes";

export type StatusTone = "gray" | "blue" | "violet" | "teal" | "green" | "amber" | "red";
export type StatusIcon = "clock" | "route" | "pin" | "store" | "check" | "alert";

export interface StatusStyle {
  tone: StatusTone;
  icon: StatusIcon;
}

export const statusStyles: Record<MainStatus, StatusStyle> = {
  NotFound: { tone: "gray", icon: "clock" },
  InfoReceived: { tone: "blue", icon: "route" },
  InTransit: { tone: "blue", icon: "route" },
  OutForDelivery: { tone: "violet", icon: "pin" },
  AvailableForPickup: { tone: "teal", icon: "store" },
  Delivered: { tone: "green", icon: "check" },
  DeliveryFailure: { tone: "amber", icon: "alert" },
  Exception: { tone: "red", icon: "alert" },
  Expired: { tone: "gray", icon: "clock" },
};

/** Classi Tailwind (scritte per intero, così Tailwind le genera) per ogni tono. */
export const toneClasses: Record<StatusTone, { soft: string; ink: string }> = {
  gray: { soft: "bg-tone-gray-soft", ink: "text-tone-gray" },
  blue: { soft: "bg-tone-blue-soft", ink: "text-tone-blue" },
  violet: { soft: "bg-tone-violet-soft", ink: "text-tone-violet" },
  teal: { soft: "bg-tone-teal-soft", ink: "text-tone-teal" },
  green: { soft: "bg-tone-green-soft", ink: "text-tone-green" },
  amber: { soft: "bg-tone-amber-soft", ink: "text-tone-amber" },
  red: { soft: "bg-tone-red-soft", ink: "text-tone-red" },
};

export const progressSteps = ["Registrato", "In transito", "In consegna", "Consegnato"] as const;

/** Fase della barra di avanzamento (0–3), ricavata dallo stato di 17TRACK: nessuna stima. */
export function progressStepIndex(status: MainStatus | null): number {
  switch (status) {
    case "InTransit":
    case "Exception":
    case "Expired":
      return 1;
    case "OutForDelivery":
    case "AvailableForPickup":
    case "DeliveryFailure":
      return 2;
    case "Delivered":
      return 3;
    default:
      return 0;
  }
}

const statusLabels: Record<TrackingLanguage, Record<MainStatus, string>> = {
  it: {
    NotFound: "Nessuna informazione",
    InfoReceived: "Info ricevute",
    InTransit: "In transito",
    OutForDelivery: "In consegna",
    AvailableForPickup: "Pronto per il ritiro",
    Delivered: "Consegnato",
    DeliveryFailure: "Consegna non riuscita",
    Exception: "Eccezione",
    Expired: "Tracciamento scaduto",
  },
  en: {
    NotFound: "No information",
    InfoReceived: "Info received",
    InTransit: "In transit",
    OutForDelivery: "Out for delivery",
    AvailableForPickup: "Ready for pickup",
    Delivered: "Delivered",
    DeliveryFailure: "Delivery failed",
    Exception: "Exception",
    Expired: "Tracking expired",
  },
};

const pendingLabels: Record<TrackingLanguage, string> = { it: "In attesa", en: "Pending" };

/**
 * Etichetta dello stato nella lingua del tracciamento (tradotta in locale, senza DeepL).
 * "NotFound" senza eventi (codice appena registrato) diventa "In attesa".
 */
export function formatStatusLabel(status: MainStatus, language: TrackingLanguage, hasEvents: boolean): string {
  if (status === "NotFound" && !hasEvents) return pendingLabels[language];
  return statusLabels[language][status];
}

/** Traduzioni dei sotto-stati più comuni di 17TRACK. */
const subStatusLabelsEn: Record<string, string> = {
  InTransit_PickedUp: "Picked up by the carrier",
  InTransit_Departure: "Departed",
  InTransit_Arrival: "Arrived at destination",
  InTransit_CustomsProcessing: "In customs",
  InTransit_CustomsReleased: "Released by customs",
  InTransit_CustomsRequiringInformation: "Customs needs information",
  DeliveryFailure_NoBody: "Recipient not available",
  DeliveryFailure_Security: "Security issue",
  DeliveryFailure_Rejected: "Refused by recipient",
  DeliveryFailure_InvalidAddress: "Invalid address",
  Exception_Returning: "Returning to sender",
  Exception_Returned: "Returned to sender",
  Exception_NoBody: "Recipient not found",
  Exception_Security: "Security issue",
  Exception_Damage: "Damaged",
  Exception_Rejected: "Refused",
  Exception_Delayed: "Delayed",
  Exception_Lost: "Lost",
  Exception_Destroyed: "Destroyed",
  Exception_Cancel: "Cancelled",
};

const subStatusLabels: Record<string, string> = {
  InTransit_PickedUp: "Ritirato dal corriere",
  InTransit_Departure: "Partito",
  InTransit_Arrival: "Arrivato a destinazione",
  InTransit_CustomsProcessing: "In dogana",
  InTransit_CustomsReleased: "Sdoganato",
  InTransit_CustomsRequiringInformation: "La dogana richiede informazioni",
  DeliveryFailure_NoBody: "Destinatario assente",
  DeliveryFailure_Security: "Problema di sicurezza",
  DeliveryFailure_Rejected: "Rifiutato dal destinatario",
  DeliveryFailure_InvalidAddress: "Indirizzo non valido",
  Exception_Returning: "In restituzione al mittente",
  Exception_Returned: "Restituito al mittente",
  Exception_NoBody: "Destinatario non trovato",
  Exception_Security: "Problema di sicurezza",
  Exception_Damage: "Pacco danneggiato",
  Exception_Rejected: "Rifiutato",
  Exception_Delayed: "In ritardo",
  Exception_Lost: "Smarrito",
  Exception_Destroyed: "Distrutto",
  Exception_Cancel: "Annullato",
};

export function formatSubStatus(subStatus: string | null, language: TrackingLanguage = "it"): string | null {
  if (!subStatus || subStatus.endsWith("_Other") || !subStatus.includes("_")) return null;
  return (language === "en" ? subStatusLabelsEn : subStatusLabels)[subStatus] ?? null;
}

const regionNames = new Intl.DisplayNames(["it"], { type: "region" });

export function formatCountry(code: string | null): string | null {
  if (!code) return null;
  if (/^[A-Za-z]{2}$/.test(code)) {
    try {
      return regionNames.of(code.toUpperCase()) ?? code;
    } catch {
      return code;
    }
  }
  return code;
}

/** Località di un evento: se è solo un codice paese (es. "IT") mostra il nome del paese. */
export function formatEventLocation(location: string | null): string | null {
  if (!location) return null;
  const trimmed = location.trim();
  return /^[A-Za-z]{2}$/.test(trimmed) ? formatCountry(trimmed) : trimmed;
}

export function formatPlace(place: TrackPlace | null): string | null {
  if (!place) return null;
  const parts = [place.city, formatCountry(place.country)].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

const dateFormatter = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const longDateFormatter = new Intl.DateTimeFormat("it-IT", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** Formatta una data "YYYY-MM-DD" (o ISO) senza spostarla di fuso orario. */
function formatDateOnly(value: string, formatter: Intl.DateTimeFormat): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : formatter.format(date);
}

export function formatEventDateTime(event: TrackEvent): { date: string; time: string | null } {
  const dateSource = event.rawDate ?? event.timeIso;
  const date = (dateSource && formatDateOnly(dateSource, dateFormatter)) ?? "Data sconosciuta";

  let time: string | null = null;
  if (event.rawTime) {
    time = event.rawTime.slice(0, 5);
  } else if (event.timeIso) {
    const match = /T(\d{2}:\d{2})/.exec(event.timeIso);
    time = match ? match[1] : null;
  }
  return { date, time };
}

interface DateParts {
  date: Date;
  day: number;
  month: number;
  year: number;
}

function parseDateOnly(value: string | null): DateParts | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  return Number.isNaN(date.getTime()) ? null : { date, day, month, year };
}

const monthFormatter = new Intl.DateTimeFormat("it-IT", { month: "long", timeZone: "UTC" });
const shortMonthFormatter = new Intl.DateTimeFormat("it-IT", { month: "short", timeZone: "UTC" });
const shortWeekdayFormatter = new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" });

/** "il 5", "l'8", "l'11", "il 1°". */
function dayWithArticle(day: number): string {
  if (day === 8 || day === 11) return `l'${day}`;
  return day === 1 ? "il 1°" : `il ${day}`;
}

export interface EstimatedDeliveryText {
  /** Testo lungo per il dettaglio: "martedì 8 dicembre" oppure "tra il 5 e il 9 dicembre". */
  long: string;
  /** Testo breve per le card: "mar 8 dic" oppure "5–9 dic". */
  short: string;
}

/** Formatta la consegna stimata fornita da 17TRACK. Nessuna stima calcolata da noi. */
export function formatEstimatedDelivery(range: { from: string | null; to: string | null }): EstimatedDeliveryText | null {
  const from = parseDateOnly(range.from);
  const to = parseDateOnly(range.to);
  const single = from && to && from.date.getTime() === to.date.getTime() ? from : (from && !to ? from : !from ? to : null);

  if (single) {
    return {
      long: longDateFormatter.format(single.date),
      short: `${shortWeekdayFormatter.format(single.date)} ${single.day} ${shortMonthFormatter.format(single.date)}`,
    };
  }
  if (!from || !to) return null;

  const [start, end] = from.date < to.date ? [from, to] : [to, from];
  const sameMonth = start.month === end.month && start.year === end.year;
  const endMonth = monthFormatter.format(end.date);
  const long = sameMonth
    ? `tra ${dayWithArticle(start.day)} e ${dayWithArticle(end.day)} ${endMonth}`
    : `tra ${dayWithArticle(start.day)} ${monthFormatter.format(start.date)} e ${dayWithArticle(end.day)} ${endMonth}`;
  const short = sameMonth
    ? `${start.day}–${end.day} ${shortMonthFormatter.format(end.date)}`
    : `${start.day} ${shortMonthFormatter.format(start.date)} – ${end.day} ${shortMonthFormatter.format(end.date)}`;
  return { long, short };
}

/** "4 dic 2026" da una data ISO o "YYYY-MM-DD" (senza spostamenti di fuso). */
export function formatShortDate(value: string | null): string | null {
  const parts = parseDateOnly(value);
  return parts ? dateFormatter.format(parts.date) : null;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSeconds = Math.round((timestamp - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("it", { numeric: "auto" });
  const absSeconds = Math.abs(diffSeconds);
  if (absSeconds < 60) return "adesso";
  if (absSeconds < 3600) return formatter.format(Math.round(diffSeconds / 60), "minute");
  if (absSeconds < 86400) return formatter.format(Math.round(diffSeconds / 3600), "hour");
  return formatter.format(Math.round(diffSeconds / 86400), "day");
}
