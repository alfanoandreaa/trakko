import type { NextRequest } from "next/server";

import { TranslateError, getCachedTranslation, translateWithDeepL } from "@/lib/deepl";
import { canSkipTranslation } from "@/lib/languageGuess";
import { checkRateLimit, consumeBudget } from "@/lib/rateLimit";
import { formatWait, getClientIp, readJsonBody } from "@/lib/requestUtils";
import {
  MAX_TRANSLATE_TEXTS,
  MAX_TRANSLATE_TEXT_LENGTH,
  MAX_TRANSLATE_TOTAL_CHARS,
  type TrackingLanguage,
  type TranslateApiResponse,
  type TranslateErrorCode,
} from "@/lib/translationTypes";

const maxBodyLength = MAX_TRANSLATE_TOTAL_CHARS * 2 + 1_000;

// DeepL Free: 500.000 caratteri al mese. Questi tetti evitano che un abuso li bruci in un giorno.
const requestsPerMinutePerIp = 20;
const charsPerHourPerIp = 20_000;
const charsPerDayGlobal = 100_000;

const errorInfo: Record<TranslateErrorCode, { httpStatus: number; message: string }> = {
  INVALID_INPUT: { httpStatus: 400, message: "Richiesta di traduzione non valida." },
  MISSING_KEY: { httpStatus: 503, message: "Traduzione non configurata sul server." },
  INVALID_KEY: { httpStatus: 502, message: "La chiave DeepL non è valida." },
  QUOTA_EXCEEDED: { httpStatus: 503, message: "Quota di traduzione esaurita per questo mese." },
  RATE_LIMIT: { httpStatus: 429, message: "DeepL sta ricevendo troppe richieste. Riprova tra poco." },
  LOCAL_RATE_LIMIT: { httpStatus: 429, message: "Troppe traduzioni in poco tempo. Riprova tra poco." },
  NETWORK: { httpStatus: 504, message: "Impossibile contattare DeepL in questo momento." },
  UPSTREAM: { httpStatus: 502, message: "DeepL ha risposto con un errore inatteso." },
};

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);

  const requestLimit = checkRateLimit(`translate:${clientIp}`, requestsPerMinutePerIp, 60_000);
  if (!requestLimit.allowed) {
    return errorResponse("LOCAL_RATE_LIMIT", requestLimit.retryAfterSeconds);
  }

  const parsed = await parseBody(request);
  if (typeof parsed === "string") {
    return errorResponse("INVALID_INPUT", undefined, parsed);
  }
  const { texts, target } = parsed;

  // 1) Testi già nella lingua giusta o già in cache: nessun carattere consumato.
  const translations: (string | null)[] = texts.map((text) => {
    if (canSkipTranslation(text, target)) return text;
    return getCachedTranslation(text, target) ?? null;
  });

  // 2) Il resto (senza duplicati) va a DeepL in una sola richiesta.
  const toSend = [...new Set(texts.filter((_, index) => translations[index] === null))];

  if (toSend.length > 0) {
    const chars = toSend.reduce((total, text) => total + text.length, 0);
    const ipBudget = consumeBudget(`translate-chars:${clientIp}`, chars, charsPerHourPerIp, 60 * 60_000);
    if (!ipBudget.allowed) {
      return errorResponse("LOCAL_RATE_LIMIT", ipBudget.retryAfterSeconds);
    }
    const globalBudget = consumeBudget("translate-chars:global", chars, charsPerDayGlobal, 24 * 60 * 60_000);
    if (!globalBudget.allowed) {
      return errorResponse("LOCAL_RATE_LIMIT", globalBudget.retryAfterSeconds);
    }

    try {
      const translated = await translateWithDeepL(toSend, target);
      const byText = new Map(toSend.map((text, index) => [text, translated[index]]));
      texts.forEach((text, index) => {
        if (translations[index] === null) translations[index] = byText.get(text) ?? text;
      });
    } catch (error) {
      if (error instanceof TranslateError) return errorResponse(error.code);
      console.error("[trakko] errore inatteso nella route /api/translate");
      return errorResponse("UPSTREAM");
    }
  }

  const body: TranslateApiResponse = {
    ok: true,
    translations: translations.map((value, index) => value ?? texts[index]),
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}

async function parseBody(request: NextRequest): Promise<{ texts: string[]; target: TrackingLanguage } | string> {
  const body = await readJsonBody(request, maxBodyLength);
  if (!body.ok) return body.message;

  if (typeof body.value !== "object" || body.value === null) return "Richiesta non valida.";
  const { texts, target } = body.value as { texts?: unknown; target?: unknown };

  if (target !== "it" && target !== "en") return "Lingua non supportata.";
  if (!Array.isArray(texts) || texts.length === 0) return "Nessun testo da tradurre.";
  if (texts.length > MAX_TRANSLATE_TEXTS) return `Al massimo ${MAX_TRANSLATE_TEXTS} testi per richiesta.`;

  let totalChars = 0;
  const cleanTexts: string[] = [];
  for (const text of texts) {
    if (typeof text !== "string") return "Testo non valido.";
    const trimmed = text.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_TRANSLATE_TEXT_LENGTH) return "Testo non valido.";
    totalChars += trimmed.length;
    cleanTexts.push(trimmed);
  }
  if (totalChars > MAX_TRANSLATE_TOTAL_CHARS) return "Troppo testo in una sola richiesta.";

  return { texts: cleanTexts, target };
}

function errorResponse(code: TranslateErrorCode, retryAfterSeconds?: number, customMessage?: string) {
  const { httpStatus, message } = errorInfo[code];
  const finalMessage =
    customMessage ??
    (code === "LOCAL_RATE_LIMIT" && retryAfterSeconds
      ? `Troppe traduzioni in poco tempo. Riprova tra ${formatWait(retryAfterSeconds)}.`
      : message);

  const body: TranslateApiResponse = {
    ok: false,
    error: { code, message: finalMessage, ...(retryAfterSeconds ? { retryAfterSeconds } : {}) },
  };
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfterSeconds) headers["Retry-After"] = String(retryAfterSeconds);
  return Response.json(body, { status: httpStatus, headers });
}
