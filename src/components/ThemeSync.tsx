"use client";

import { useEffect } from "react";

import { useSettings } from "@/hooks/useSettings";
import { applyTheme, settingsStore } from "@/lib/settings";

/** Applica il tema scelto e, in modalità automatica, segue il tema del sistema. */
export function ThemeSync() {
  const { settings } = useSettings();
  const preference = settings.theme;

  useEffect(() => {
    // Durante l'idratazione `preference` vale ancora il default del server:
    // leggiamo il valore reale dallo store per non far lampeggiare il tema.
    const current = settingsStore.getSnapshot().theme;
    applyTheme(current);
    if (current !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => applyTheme("system");
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [preference]);

  return null;
}
