// Tipi condivisi tra client e server per la traduzione degli eventi (route /api/translate).

export type TrackingLanguage = "it" | "en";

/** Codici lingua di destinazione accettati da DeepL. */
export type DeepLTargetLang = "IT" | "EN-GB";

export const deeplTargetByLanguage: Record<TrackingLanguage, DeepLTargetLang> = {
  it: "IT",
  en: "EN-GB",
};

export const MAX_TRANSLATE_TEXTS = 50;
export const MAX_TRANSLATE_TEXT_LENGTH = 500;
export const MAX_TRANSLATE_TOTAL_CHARS = 8_000;

export type TranslateErrorCode =
  | "INVALID_INPUT"
  | "MISSING_KEY"
  | "INVALID_KEY"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMIT"
  | "LOCAL_RATE_LIMIT"
  | "NETWORK"
  | "UPSTREAM";

export interface TranslateRequestBody {
  texts: string[];
  target: TrackingLanguage;
}

export interface TranslateSuccessResponse {
  ok: true;
  /** Stesso ordine e stessa lunghezza di `texts`. */
  translations: string[];
}

export interface TranslateErrorResponse {
  ok: false;
  error: { code: TranslateErrorCode; message: string; retryAfterSeconds?: number };
}

export type TranslateApiResponse = TranslateSuccessResponse | TranslateErrorResponse;

// --- Formato dell'API DeepL v2 (https://developers.deepl.com/api-reference/translate) ---

export interface DeepLTranslateRequest {
  text: string[];
  target_lang: DeepLTargetLang;
  source_lang?: string;
}

export interface DeepLTranslation {
  /** Lingua rilevata, es. "EN", "IT", "ZH". */
  detected_source_language: string;
  text: string;
  /** Presente solo se la richiesta imposta show_billed_characters. */
  billed_characters?: number;
}

export interface DeepLTranslateResponse {
  translations: DeepLTranslation[];
}

/** Corpo delle risposte di errore: `message` è per umani, non va confrontato come stringa. */
export interface DeepLErrorBody {
  message?: string;
  detail?: string;
  code?: number | string;
}
