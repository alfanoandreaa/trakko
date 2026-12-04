// Chiamate dal browser alle route dell'app. Nessuna chiave qui: tutto passa dal server.
import {
  MAX_REFRESH_NUMBERS,
  type RefreshApiResponse,
  type RefreshItem,
  type TrackApiResponse,
  type TrackErrorResponse,
} from "./trackTypes";
import {
  MAX_TRANSLATE_TEXTS,
  MAX_TRANSLATE_TOTAL_CHARS,
  type TrackingLanguage,
  type TranslateApiResponse,
  type TranslateRequestBody,
} from "./translationTypes";

export class RequestCancelledError extends Error {}

const unexpectedResponse: TrackErrorResponse = {
  ok: false,
  error: { code: "UPSTREAM", message: "Il server ha risposto in modo inatteso. Riprova tra poco." },
};

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw new RequestCancelledError();
    throw error;
  }
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function requestTracking(
  number: string,
  mode: "start" | "poll",
  signal: AbortSignal,
): Promise<TrackApiResponse> {
  return (await postJson<TrackApiResponse>("/api/track", { number, mode }, signal)) ?? unexpectedResponse;
}

/**
 * Aggiorna i codici in blocchi da 40 (una richiesta per blocco, in sequenza).
 * Restituisce gli esiti raccolti e l'eventuale errore che ha interrotto il giro.
 */
export async function requestRefresh(
  numbers: string[],
): Promise<{ items: RefreshItem[]; error: TrackErrorResponse["error"] | null }> {
  const items: RefreshItem[] = [];
  for (let start = 0; start < numbers.length; start += MAX_REFRESH_NUMBERS) {
    const chunk = numbers.slice(start, start + MAX_REFRESH_NUMBERS);
    let response: RefreshApiResponse | null;
    try {
      response = await postJson<RefreshApiResponse>("/api/track", { mode: "refresh", numbers: chunk });
    } catch {
      return { items, error: { code: "NETWORK", message: "Connessione assente o instabile." } };
    }
    if (!response) return { items, error: unexpectedResponse.error };
    if (!response.ok) return { items, error: response.error };
    items.push(...response.items);
  }
  return { items, error: null };
}

/** Divide i testi in richieste che rispettano i limiti della route /api/translate. */
export function chunkTexts(texts: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;
  for (const text of texts) {
    if (current.length > 0 && (current.length >= MAX_TRANSLATE_TEXTS || currentChars + text.length > MAX_TRANSLATE_TOTAL_CHARS)) {
      chunks.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(text);
    currentChars += text.length;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

export async function requestTranslations(texts: string[], target: TrackingLanguage): Promise<TranslateApiResponse> {
  const body: TranslateRequestBody = { texts, target };
  try {
    const response = await postJson<TranslateApiResponse>("/api/translate", body);
    return response ?? { ok: false, error: { code: "UPSTREAM", message: "Risposta inattesa." } };
  } catch {
    return { ok: false, error: { code: "NETWORK", message: "Connessione assente o instabile." } };
  }
}
