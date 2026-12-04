import type { NextRequest } from "next/server";

import { checkRateLimit } from "@/lib/rateLimit";
import { formatWait, getClientIp, readJsonBody } from "@/lib/requestUtils";
import { getTrackInfo, getTrackInfoBatch, registerNumber } from "@/lib/seventeenTrack";
import { TrackError, trackErrors } from "@/lib/trackErrors";
import { normalizeTrackingNumber, validateTrackingNumber } from "@/lib/trackingNumber";
import {
  MAX_REFRESH_NUMBERS,
  type RefreshApiResponse,
  type TrackApiResponse,
  type TrackErrorCode,
  type TrackErrorResponse,
} from "@/lib/trackTypes";

// 40 codici da 50 caratteri + JSON: 4 KB bastano e avanzano.
const maxBodyLength = 4_000;
const maxRawNumberLength = 200;

// Limiti volutamente stretti per non bruciare le 100 registrazioni mensili.
const requestsPerMinutePerIp = 30;
const registrationsPer10MinPerIp = 5;
const registrationsPerHourGlobal = 20;
// "refresh" non consuma quota, ma 17TRACK accetta al massimo 3 richieste al secondo.
const refreshesPerMinutePerIp = 6;
const refreshesPerMinuteGlobal = 60;

type ParsedBody =
  | { mode: "start" | "poll"; number: string }
  | { mode: "refresh"; numbers: string[] };

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);

  const generalLimit = checkRateLimit(`all:${clientIp}`, requestsPerMinutePerIp, 60_000);
  if (!generalLimit.allowed) {
    return errorResponse("LOCAL_RATE_LIMIT", generalLimit.retryAfterSeconds);
  }

  const parsed = await parseBody(request);
  if (typeof parsed === "string") {
    return errorResponse("INVALID_INPUT", undefined, parsed);
  }

  if (parsed.mode === "refresh") {
    return handleRefresh(parsed.numbers, clientIp);
  }

  const { number, mode } = parsed;

  if (mode === "start") {
    const ipLimit = checkRateLimit(`register:${clientIp}`, registrationsPer10MinPerIp, 10 * 60_000);
    if (!ipLimit.allowed) {
      return errorResponse("LOCAL_RATE_LIMIT", ipLimit.retryAfterSeconds);
    }
    const globalLimit = checkRateLimit("register:global", registrationsPerHourGlobal, 60 * 60_000);
    if (!globalLimit.allowed) {
      return errorResponse("LOCAL_RATE_LIMIT", globalLimit.retryAfterSeconds);
    }
  }

  try {
    if (mode === "start") {
      await registerNumber(number);
    }
    const outcome = await getTrackInfo(number);
    return Response.json(
      { ok: true, pending: outcome.pending, result: outcome.result } satisfies TrackApiResponse,
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleUnexpected(error);
  }
}

/** Solo lettura: chiama /gettrackinfo con più codici, senza mai registrarli. */
async function handleRefresh(numbers: string[], clientIp: string) {
  const ipLimit = checkRateLimit(`refresh:${clientIp}`, refreshesPerMinutePerIp, 60_000);
  if (!ipLimit.allowed) {
    return errorResponse("LOCAL_RATE_LIMIT", ipLimit.retryAfterSeconds);
  }
  const globalLimit = checkRateLimit("refresh:global", refreshesPerMinuteGlobal, 60_000);
  if (!globalLimit.allowed) {
    return errorResponse("LOCAL_RATE_LIMIT", globalLimit.retryAfterSeconds);
  }

  try {
    const items = await getTrackInfoBatch(numbers);
    return Response.json({ ok: true, items } satisfies RefreshApiResponse, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleUnexpected(error);
  }
}

function handleUnexpected(error: unknown) {
  if (error instanceof TrackError) {
    return errorResponse(error.code);
  }
  console.error("[trakko] errore inatteso nella route /api/track");
  return errorResponse("UPSTREAM");
}

async function parseBody(request: NextRequest): Promise<ParsedBody | string> {
  const body = await readJsonBody(request, maxBodyLength);
  if (!body.ok) return body.message;

  const value = body.value;
  if (typeof value !== "object" || value === null) {
    return "Richiesta non valida.";
  }

  const { number: rawNumber, numbers: rawNumbers, mode: rawMode } = value as {
    number?: unknown;
    numbers?: unknown;
    mode?: unknown;
  };

  if (rawMode === "refresh") {
    return parseRefreshNumbers(rawNumbers);
  }

  const number = parseNumber(rawNumber);
  if (!number.ok) return number.message;

  return { number: number.value, mode: rawMode === "poll" ? "poll" : "start" };
}

function parseNumber(rawNumber: unknown): { ok: true; value: string } | { ok: false; message: string } {
  if (typeof rawNumber !== "string" || rawNumber.length > maxRawNumberLength) {
    return { ok: false, message: "Il codice non è valido." };
  }
  const number = normalizeTrackingNumber(rawNumber);
  const validationError = validateTrackingNumber(number);
  return validationError ? { ok: false, message: validationError } : { ok: true, value: number };
}

function parseRefreshNumbers(rawNumbers: unknown): ParsedBody | string {
  if (!Array.isArray(rawNumbers) || rawNumbers.length === 0) {
    return "Nessun codice da aggiornare.";
  }
  if (rawNumbers.length > MAX_REFRESH_NUMBERS) {
    return `Puoi aggiornare al massimo ${MAX_REFRESH_NUMBERS} codici per volta.`;
  }

  const numbers: string[] = [];
  for (const rawNumber of rawNumbers) {
    const parsed = parseNumber(rawNumber);
    if (!parsed.ok) return parsed.message;
    if (!numbers.includes(parsed.value)) numbers.push(parsed.value);
  }
  return { mode: "refresh", numbers };
}

function errorResponse(code: TrackErrorCode, retryAfterSeconds?: number, customMessage?: string) {
  const { httpStatus, message } = trackErrors[code];
  const finalMessage =
    customMessage ??
    (code === "LOCAL_RATE_LIMIT" && retryAfterSeconds
      ? `Hai fatto troppe ricerche in poco tempo. Riprova tra ${formatWait(retryAfterSeconds)}.`
      : message);

  const body: TrackErrorResponse = {
    ok: false,
    error: { code, message: finalMessage, ...(retryAfterSeconds ? { retryAfterSeconds } : {}) },
  };

  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfterSeconds) headers["Retry-After"] = String(retryAfterSeconds);

  return Response.json(body, { status: httpStatus, headers });
}
