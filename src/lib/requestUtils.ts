import "server-only";

import type { NextRequest } from "next/server";

export function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstIp = forwardedFor?.split(",")[0]?.trim();
  return firstIp || request.headers.get("x-real-ip") || "unknown";
}

export function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} secondi`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minuto" : `${minutes} minuti`;
}

/**
 * Legge un body JSON con limite di dimensione.
 * Restituisce il valore parsato oppure un messaggio d'errore in italiano.
 */
export async function readJsonBody(
  request: NextRequest,
  maxLength: number,
): Promise<{ ok: true; value: unknown } | { ok: false; message: string }> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return { ok: false, message: "Richiesta non valida." };
  }

  const rawText = await request.text();
  if (rawText.length > maxLength) {
    return { ok: false, message: "Richiesta troppo grande." };
  }

  try {
    return { ok: true, value: JSON.parse(rawText) };
  } catch {
    return { ok: false, message: "Richiesta non valida." };
  }
}
