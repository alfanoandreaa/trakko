import type { NextRequest } from "next/server";

import { checkRateLimit } from "@/lib/rateLimit";
import { getTrackInfo, registerNumber } from "@/lib/seventeenTrack";
import { TrackError, trackErrors } from "@/lib/trackErrors";
import { normalizeTrackingNumber, validateTrackingNumber } from "@/lib/trackingNumber";
import type { TrackApiResponse, TrackErrorCode, TrackMode } from "@/lib/trackTypes";

const maxBodyLength = 1_000;
const maxRawNumberLength = 200;

// Limiti volutamente stretti per non bruciare le 100 registrazioni mensili.
const requestsPerMinutePerIp = 30;
const registrationsPer10MinPerIp = 5;
const registrationsPerHourGlobal = 20;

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
    if (error instanceof TrackError) {
      return errorResponse(error.code);
    }
    console.error("[trakko] errore inatteso nella route /api/track");
    return errorResponse("UPSTREAM");
  }
}

async function parseBody(request: NextRequest): Promise<{ number: string; mode: TrackMode } | string> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return "Richiesta non valida.";
  }

  const rawText = await request.text();
  if (rawText.length > maxBodyLength) {
    return "Richiesta troppo grande.";
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return "Richiesta non valida.";
  }

  if (typeof body !== "object" || body === null) {
    return "Richiesta non valida.";
  }

  const { number: rawNumber, mode: rawMode } = body as { number?: unknown; mode?: unknown };
  if (typeof rawNumber !== "string" || rawNumber.length > maxRawNumberLength) {
    return "Il codice non è valido.";
  }

  const number = normalizeTrackingNumber(rawNumber);
  const validationError = validateTrackingNumber(number);
  if (validationError) {
    return validationError;
  }

  const mode: TrackMode = rawMode === "poll" ? "poll" : "start";
  return { number, mode };
}

function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstIp = forwardedFor?.split(",")[0]?.trim();
  return firstIp || request.headers.get("x-real-ip") || "unknown";
}

function errorResponse(code: TrackErrorCode, retryAfterSeconds?: number, customMessage?: string) {
  const { httpStatus, message } = trackErrors[code];
  const finalMessage =
    customMessage ??
    (code === "LOCAL_RATE_LIMIT" && retryAfterSeconds
      ? `Hai fatto troppe ricerche in poco tempo. Riprova tra ${formatWait(retryAfterSeconds)}.`
      : message);

  const body: TrackApiResponse = {
    ok: false,
    error: { code, message: finalMessage, ...(retryAfterSeconds ? { retryAfterSeconds } : {}) },
  };

  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfterSeconds) headers["Retry-After"] = String(retryAfterSeconds);

  return Response.json(body, { status: httpStatus, headers });
}

function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} secondi`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minuto" : `${minutes} minuti`;
}
