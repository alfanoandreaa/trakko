import type { MainStatus, TrackEvent, TrackPlace } from "./trackTypes";

export interface StatusStyle {
  label: string;
  className: string;
  dotClassName: string;
}

export const statusStyles: Record<MainStatus, StatusStyle> = {
  NotFound: {
    label: "Nessuna informazione",
    className: "bg-zinc-100 text-zinc-700 ring-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
    dotClassName: "bg-zinc-400",
  },
  InfoReceived: {
    label: "Info ricevute",
    className: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950 dark:text-sky-300 dark:ring-sky-900",
    dotClassName: "bg-sky-500",
  },
  InTransit: {
    label: "In transito",
    className: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:ring-blue-900",
    dotClassName: "bg-blue-500",
  },
  OutForDelivery: {
    label: "In consegna",
    className: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:ring-violet-900",
    dotClassName: "bg-violet-500",
  },
  AvailableForPickup: {
    label: "Pronto per il ritiro",
    className: "bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:ring-teal-900",
    dotClassName: "bg-teal-500",
  },
  Delivered: {
    label: "Consegnato",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900",
    dotClassName: "bg-emerald-500",
  },
  DeliveryFailure: {
    label: "Consegna non riuscita",
    className: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-900",
    dotClassName: "bg-amber-500",
  },
  Exception: {
    label: "Eccezione",
    className: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950 dark:text-red-300 dark:ring-red-900",
    dotClassName: "bg-red-500",
  },
  Expired: {
    label: "Tracciamento scaduto",
    className: "bg-zinc-100 text-zinc-600 ring-zinc-300 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700",
    dotClassName: "bg-zinc-400",
  },
};

/** Traduzioni dei sotto-stati più comuni di 17TRACK. */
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

export function formatSubStatus(subStatus: string | null): string | null {
  if (!subStatus || subStatus.endsWith("_Other") || !subStatus.includes("_")) return null;
  return subStatusLabels[subStatus] ?? null;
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

export function formatEstimatedDelivery(range: { from: string | null; to: string | null }): string | null {
  const from = range.from ? formatDateOnly(range.from, longDateFormatter) : null;
  const to = range.to ? formatDateOnly(range.to, longDateFormatter) : null;
  if (from && to && from !== to) return `tra ${from} e ${to}`;
  return from ?? to;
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
