import { createStorageStore, safeJsonParse } from "./storageStore";
import type { TrackingLanguage } from "./translationTypes";

export type ThemePreference = "light" | "dark" | "system";

export interface Settings {
  trackingLanguage: TrackingLanguage;
  theme: ThemePreference;
}

interface StoredSettingsV1 extends Settings {
  version: 1;
}

export const settingsStorageKey = "trakko-settings";
/** Chiave usata dalla versione precedente per il solo tema. */
const legacyThemeKey = "trakko-theme";

export const defaultSettings: Settings = { trackingLanguage: "it", theme: "system" };

function parseSettings(raw: string | null): Settings {
  const value = safeJsonParse(raw);
  if (typeof value !== "object" || value === null) return defaultSettings;
  const stored = value as Partial<StoredSettingsV1>;
  if (stored.version !== 1) return defaultSettings;
  return {
    trackingLanguage: stored.trackingLanguage === "en" ? "en" : "it",
    theme: stored.theme === "light" || stored.theme === "dark" ? stored.theme : "system",
  };
}

function migrateLegacyTheme() {
  const legacy = window.localStorage.getItem(legacyThemeKey);
  if (legacy === null) return;
  if (window.localStorage.getItem(settingsStorageKey) === null && (legacy === "light" || legacy === "dark")) {
    const migrated: StoredSettingsV1 = { version: 1, ...defaultSettings, theme: legacy };
    window.localStorage.setItem(settingsStorageKey, JSON.stringify(migrated));
  }
  window.localStorage.removeItem(legacyThemeKey);
}

export const settingsStore = createStorageStore<Settings>({
  key: settingsStorageKey,
  fallback: defaultSettings,
  parse: parseSettings,
  serialize: (settings) => JSON.stringify({ version: 1, ...settings } satisfies StoredSettingsV1),
  migrate: migrateLegacyTheme,
});

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference !== "system") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(preference: ThemePreference) {
  const theme = resolveTheme(preference);
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
}

/** Script eseguito prima del render per evitare il "lampo" del tema sbagliato. */
export const themeInitScript = `(function(){try{var t="system";var s=localStorage.getItem("${settingsStorageKey}");if(s){var p=JSON.parse(s);if(p&&(p.theme==="light"||p.theme==="dark"))t=p.theme}else{var l=localStorage.getItem("${legacyThemeKey}");if(l==="light"||l==="dark")t=l}if(t==="system"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.classList.toggle("dark",t==="dark");document.documentElement.style.colorScheme=t}catch(e){}})();`;
