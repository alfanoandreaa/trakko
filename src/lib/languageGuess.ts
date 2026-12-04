import type { TrackingLanguage } from "./translationTypes";

// Riconoscimento molto prudente di italiano/inglese, usato solo per NON mandare a DeepL
// testi che sono già nella lingua giusta. Se ha dubbi restituisce null e il testo viene tradotto.

const italianWords = new Set([
  "il", "lo", "la", "le", "gli", "di", "del", "della", "dello", "dei", "delle", "al", "alla", "allo",
  "ai", "alle", "con", "per", "da", "dal", "dalla", "dai", "sul", "sulla", "nel", "nella", "nei",
  "è", "stato", "stata", "spedizione", "pacco", "consegna", "consegnato", "consegnata", "presso",
  "centro", "smistamento", "partito", "partita", "arrivato", "arrivata", "destinatario", "ritiro",
  "corriere", "lavorazione", "ufficio", "postale", "accettazione", "uscita", "ingresso", "non",
  "un", "una", "uno", "transito", "giacenza", "affidato", "preso", "carico", "mittente", "dogana",
  "sdoganato", "spedito", "inviato", "ricevuto", "disponibile", "operativo", "filiale", "deposito",
]);

const englishWords = new Set([
  "the", "of", "to", "and", "at", "is", "has", "been", "was", "for", "by", "from", "on", "with",
  "your", "package", "parcel", "shipment", "delivered", "delivery", "arrived", "departed",
  "facility", "processed", "processing", "out", "received", "picked", "up", "customs", "transit",
  "sorting", "center", "centre", "origin", "destination", "country", "item", "order", "label",
  "created", "carrier", "attempted", "awaiting", "handed", "over", "shipped", "left", "arrival",
  "departure", "hub", "info", "information", "ready", "pickup", "collection", "returned", "sender",
]);

export function guessLanguage(text: string): TrackingLanguage | null {
  const words = text.toLowerCase().match(/\p{L}+/gu);
  if (!words || words.length === 0) return null;

  let italianHits = 0;
  let englishHits = 0;
  for (const word of words) {
    if (italianWords.has(word)) italianHits += 1;
    if (englishWords.has(word)) englishHits += 1;
  }

  const required = words.length <= 2 ? 1 : 2;
  if (italianHits >= required && englishHits === 0) return "it";
  if (englishHits >= required && italianHits === 0) return "en";
  return null;
}

/** true se il testo non contiene lettere (date, codici, numeri): non ha senso tradurlo. */
export function hasNothingToTranslate(text: string): boolean {
  return !/\p{L}/u.test(text);
}

/** true se possiamo saltare la traduzione verso `target` senza chiedere a DeepL. */
export function canSkipTranslation(text: string, target: TrackingLanguage): boolean {
  return hasNothingToTranslate(text) || guessLanguage(text) === target;
}
