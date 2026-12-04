// Piccolo store su localStorage compatibile con useSyncExternalStore.
// Si aggiorna anche quando un'altra scheda modifica la stessa chiave.

export interface StorageStore<T> {
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  subscribe: (onChange: () => void) => () => void;
  update: (updater: (current: T) => T) => void;
}

interface StorageStoreOptions<T> {
  key: string;
  fallback: T;
  parse: (raw: string | null) => T;
  serialize: (value: T) => string | null;
  /** Eseguita una sola volta, al primo accesso nel browser (es. migrazione da vecchie chiavi). */
  migrate?: () => void;
}

export function createStorageStore<T>(options: StorageStoreOptions<T>): StorageStore<T> {
  const changeEvent = `trakko-store:${options.key}`;
  let migrated = false;
  let cachedRaw: string | null | undefined;
  let cachedValue: T = options.fallback;

  const readRaw = (): string | null => {
    try {
      return window.localStorage.getItem(options.key);
    } catch {
      return null;
    }
  };

  const getSnapshot = (): T => {
    if (!migrated) {
      migrated = true;
      try {
        options.migrate?.();
      } catch {
        // Una migrazione fallita non deve bloccare l'app.
      }
    }
    const raw = readRaw();
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedValue = options.parse(raw);
    }
    return cachedValue;
  };

  const subscribe = (onChange: () => void) => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === options.key) onChange();
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(changeEvent, onChange);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(changeEvent, onChange);
    };
  };

  const update = (updater: (current: T) => T) => {
    const next = updater(getSnapshot());
    const serialized = options.serialize(next);
    try {
      if (serialized === null) {
        window.localStorage.removeItem(options.key);
      } else {
        window.localStorage.setItem(options.key, serialized);
      }
      cachedRaw = serialized;
    } catch {
      // localStorage pieno o non disponibile: i dati valgono solo per questa sessione.
      cachedRaw = undefined;
    }
    cachedValue = next;
    window.dispatchEvent(new Event(changeEvent));
  };

  return { getSnapshot, getServerSnapshot: () => options.fallback, subscribe, update };
}

export function safeJsonParse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
