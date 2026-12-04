import type { TrackErrorCode } from "./trackTypes";

interface ErrorInfo {
  httpStatus: number;
  message: string;
}

export const trackErrors: Record<TrackErrorCode, ErrorInfo> = {
  INVALID_INPUT: {
    httpStatus: 400,
    message: "Il codice non è valido: usa solo lettere, numeri e trattini.",
  },
  MISSING_KEY: {
    httpStatus: 500,
    message: "Il servizio non è configurato: manca la chiave di 17TRACK sul server.",
  },
  INVALID_KEY: {
    httpStatus: 502,
    message: "La chiave di 17TRACK non è valida o l'account è disabilitato.",
  },
  QUOTA_DAILY: {
    httpStatus: 429,
    message: "Limite giornaliero di nuove registrazioni raggiunto. Riprova domani.",
  },
  QUOTA_MONTHLY: {
    httpStatus: 429,
    message:
      "Quota mensile di 17TRACK esaurita: non posso tracciare nuovi codici. Quelli già cercati restano consultabili.",
  },
  RATE_LIMIT: {
    httpStatus: 429,
    message: "17TRACK sta ricevendo troppe richieste. Aspetta qualche secondo e riprova.",
  },
  LOCAL_RATE_LIMIT: {
    httpStatus: 429,
    message: "Hai fatto troppe ricerche in poco tempo. Riprova tra poco.",
  },
  NOT_FOUND: {
    httpStatus: 404,
    message: "Nessuna spedizione trovata per questo codice. Controlla di averlo copiato bene.",
  },
  CARRIER_NOT_DETECTED: {
    httpStatus: 422,
    message: "Non riesco a riconoscere il corriere da questo codice. Verifica che sia corretto.",
  },
  NETWORK: {
    httpStatus: 504,
    message: "Impossibile contattare 17TRACK in questo momento. Riprova tra poco.",
  },
  UPSTREAM: {
    httpStatus: 502,
    message: "17TRACK ha risposto con un errore inatteso. Riprova tra poco.",
  },
};

export class TrackError extends Error {
  readonly code: TrackErrorCode;

  constructor(code: TrackErrorCode) {
    super(trackErrors[code].message);
    this.name = "TrackError";
    this.code = code;
  }
}

/** Traduce i codici di errore numerici di 17TRACK nei codici dell'app. */
export function mapApiErrorCode(apiCode: number): TrackErrorCode {
  switch (apiCode) {
    case -18010001: // IP non in whitelist
    case -18010002: // chiave non valida
    case -18010004: // account disabilitato
    case -18010005: // accesso non autorizzato
      return "INVALID_KEY";
    case -18019907:
      return "QUOTA_DAILY";
    case -18019908:
      return "QUOTA_MONTHLY";
    case -18019902:
      return "NOT_FOUND";
    case -18019903:
      return "CARRIER_NOT_DETECTED";
    case -18010010:
    case -18010011:
    case -18010012:
    case -18010013:
    case -18010015:
      return "INVALID_INPUT";
    default:
      return "UPSTREAM";
  }
}
