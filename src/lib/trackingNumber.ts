export const MIN_NUMBER_LENGTH = 5;
export const MAX_NUMBER_LENGTH = 50;

const allowedPattern = /^[A-Z0-9-]+$/;

/** Rimuove spazi (anche interni) e porta tutto in maiuscolo. */
export function normalizeTrackingNumber(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

/** Restituisce un messaggio d'errore in italiano, oppure null se il codice è valido. */
export function validateTrackingNumber(number: string): string | null {
  if (number.length === 0) {
    return "Inserisci un codice di tracciamento.";
  }
  if (number.length < MIN_NUMBER_LENGTH) {
    return `Il codice è troppo corto (minimo ${MIN_NUMBER_LENGTH} caratteri).`;
  }
  if (number.length > MAX_NUMBER_LENGTH) {
    return `Il codice è troppo lungo (massimo ${MAX_NUMBER_LENGTH} caratteri).`;
  }
  if (!allowedPattern.test(number)) {
    return "Il codice può contenere solo lettere, numeri e trattini.";
  }
  return null;
}
