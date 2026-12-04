import "server-only";

import {
  type DeepLTranslateRequest,
  type DeepLTranslateResponse,
  type TrackingLanguage,
  type TranslateErrorCode,
  deeplTargetByLanguage,
} from "./translationTypes";

// Le chiavi dei piani gratuiti finiscono con ":fx" e usano api-free (come fanno le librerie
// ufficiali di DeepL). Le altre chiavi usano l'endpoint Pro.
const freeBaseUrl = "https://api-free.deepl.com";
const proBaseUrl = "https://api.deepl.com";

function baseUrlForKey(apiKey: string): string {
  return apiKey.endsWith(":fx") ? freeBaseUrl : proBaseUrl;
}
const requestTimeoutMs = 10_000;
const maxCacheEntries = 5_000;

export class TranslateError extends Error {
  readonly code: TranslateErrorCode;

  constructor(code: TranslateErrorCode) {
    super(code);
    this.name = "TranslateError";
    this.code = code;
  }
}

// Cache in memoria per istanza: stesso testo + stessa lingua = zero caratteri consumati.
const cache = new Map<string, string>();

function cacheKey(text: string, target: TrackingLanguage): string {
  return `${target}|${text}`;
}

export function getCachedTranslation(text: string, target: TrackingLanguage): string | undefined {
  return cache.get(cacheKey(text, target));
}

function storeTranslation(text: string, target: TrackingLanguage, translated: string) {
  const key = cacheKey(text, target);
  cache.delete(key);
  cache.set(key, translated);
  if (cache.size > maxCacheEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
}

/** Solo per i test. */
export function clearTranslationCacheForTests() {
  cache.clear();
}

function getApiKey(): string {
  const key = process.env.DEEPL_API_KEY?.trim();
  if (!key) throw new TranslateError("MISSING_KEY");
  return key;
}

/**
 * Traduce i testi con una sola richiesta a DeepL e salva il risultato in cache.
 * Restituisce le traduzioni nello stesso ordine.
 */
export async function translateWithDeepL(texts: string[], target: TrackingLanguage): Promise<string[]> {
  if (texts.length === 0) return [];
  const apiKey = getApiKey();

  const payload: DeepLTranslateRequest = { text: texts, target_lang: deeplTargetByLanguage[target] };
  let response: Response;
  try {
    response = await fetch(`${baseUrlForKey(apiKey)}/v2/translate`, {
      method: "POST",
      headers: {
        Authorization: `DeepL-Auth-Key ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
  } catch {
    // Non loggare l'errore completo: potrebbe contenere l'header con la chiave.
    console.error("[trakko] translate: errore di rete verso DeepL");
    throw new TranslateError("NETWORK");
  }

  if (!response.ok) {
    throw new TranslateError(await mapHttpError(response));
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new TranslateError("UPSTREAM");
  }
  if (!isTranslateResponse(body) || body.translations.length !== texts.length) {
    console.error("[trakko] translate: risposta di DeepL in formato inatteso");
    throw new TranslateError("UPSTREAM");
  }

  return body.translations.map((translation, index) => {
    const original = texts[index];
    const detected = translation.detected_source_language.toUpperCase();
    // Se DeepL dice che era già nella lingua giusta, teniamo il testo originale.
    const alreadyInTarget = detected === deeplTargetByLanguage[target].slice(0, 2);
    const translated = alreadyInTarget ? original : translation.text;
    storeTranslation(original, target, translated);
    return translated;
  });
}

async function mapHttpError(response: Response): Promise<TranslateErrorCode> {
  // Il body (DeepLErrorBody) contiene solo un messaggio per umani: decidiamo in base allo status.
  await response.body?.cancel().catch(() => {});

  switch (response.status) {
    case 401:
    case 403:
      console.error("[trakko] translate: chiave DeepL non valida");
      return "INVALID_KEY";
    case 456:
      console.error("[trakko] translate: quota DeepL esaurita");
      return "QUOTA_EXCEEDED";
    case 429:
      return "RATE_LIMIT";
    default:
      console.error(`[trakko] translate: HTTP ${response.status} da DeepL`);
      return "UPSTREAM";
  }
}

function isTranslateResponse(value: unknown): value is DeepLTranslateResponse {
  if (typeof value !== "object" || value === null) return false;
  const translations = (value as { translations?: unknown }).translations;
  return (
    Array.isArray(translations) &&
    translations.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as { text?: unknown }).text === "string" &&
        typeof (item as { detected_source_language?: unknown }).detected_source_language === "string",
    )
  );
}
