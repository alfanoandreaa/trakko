"use client";

import { useRef } from "react";

import { CloseIcon, GearIcon } from "@/components/Icons";
import { useSettings } from "@/hooks/useSettings";
import type { ThemePreference } from "@/lib/settings";
import type { TrackingLanguage } from "@/lib/translationTypes";

const languageOptions: { value: TrackingLanguage; label: string }[] = [
  { value: "it", label: "Italiano" },
  { value: "en", label: "English" },
];

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Chiaro" },
  { value: "dark", label: "Scuro" },
  { value: "system", label: "Automatico" },
];

export function SettingsButton() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { settings, updateSettings } = useSettings();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-label="Impostazioni"
        title="Impostazioni"
        className="inline-flex size-10 items-center justify-center rounded-full text-zinc-600 transition hover:bg-zinc-200/70 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
      >
        <GearIcon />
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="settings-title"
        onClick={(event) => {
          // Tap sullo sfondo scuro: chiude.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-3xl bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-zinc-950/50 backdrop:backdrop-blur-sm dark:bg-zinc-900 dark:text-zinc-100"
      >
        <div className="space-y-6 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 id="settings-title" className="text-lg font-bold tracking-tight">
              Impostazioni
            </h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Chiudi impostazioni"
              className="inline-flex size-9 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <CloseIcon />
            </button>
          </div>

          <OptionGroup
            legend="Lingua del tracciamento"
            hint="Traduce gli aggiornamenti del corriere e lo stato del pacco."
            name="trkLanguage"
            options={languageOptions}
            value={settings.trackingLanguage}
            onChange={(trackingLanguage) => updateSettings({ trackingLanguage })}
          />

          <OptionGroup
            legend="Tema"
            name="trkTheme"
            options={themeOptions}
            value={settings.theme}
            onChange={(theme) => updateSettings({ theme })}
          />

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Le impostazioni e i tuoi pacchi sono salvati solo in questo browser.
          </p>
        </div>
      </dialog>
    </>
  );
}

function OptionGroup<T extends string>({
  legend,
  hint,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  hint?: string;
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      {hint && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{hint}</p>}
      <div
        className="mt-2.5 grid gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex cursor-pointer items-center justify-center rounded-xl px-2 py-2 text-sm font-medium text-zinc-600 transition has-checked:bg-white has-checked:text-zinc-900 has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-orange-500 dark:text-zinc-400 dark:has-checked:bg-zinc-950 dark:has-checked:text-zinc-50"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
