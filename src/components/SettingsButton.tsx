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

const themeOptions: { value: ThemePreference; label: string; preview: string; line: string }[] = [
  { value: "light", label: "Chiaro", preview: "bg-[#f7f6f3]", line: "bg-[#d9d6cf]" },
  { value: "dark", label: "Scuro", preview: "bg-[#0e0f11]", line: "bg-[#3a3c44]" },
  { value: "system", label: "Automatico", preview: "bg-[linear-gradient(90deg,#f7f6f3_50%,#0e0f11_50%)]", line: "bg-[#8a8c93]" },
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
        className="flex size-11 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <GearIcon className="size-[22px]" />
      </button>

      {/* Pannello dal basso su telefono, finestra centrata su schermi più larghi. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="settings-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="mx-auto mt-auto mb-0 w-full max-w-lg rounded-t-[28px] bg-surface p-0 text-ink shadow-[0_-12px_40px_rgba(0,0,0,0.18)] backdrop:bg-black/45 sm:mb-auto sm:w-[calc(100%-2rem)] sm:rounded-[28px]"
      >
        <div className="flex flex-col gap-[22px] px-5 pt-2.5 pb-[max(2.125rem,env(safe-area-inset-bottom))] sm:pb-6">
          <span aria-hidden className="h-[5px] w-10 self-center rounded-full bg-line-strong sm:hidden" />
          <div className="-mt-1.5 flex items-center justify-between sm:mt-1">
            <h2 id="settings-title" className="text-[22px] font-extrabold tracking-[-0.03em]">
              Impostazioni
            </h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Chiudi impostazioni"
              className="-mr-2 flex size-11 items-center justify-center rounded-full bg-surface-2 text-ink"
            >
              <CloseIcon className="size-[18px]" />
            </button>
          </div>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="text-[15px] font-bold">Lingua del tracciamento</legend>
            <p className="-mt-0.5 text-[13px] leading-relaxed text-muted">
              Traduce gli aggiornamenti del corriere e lo stato del pacco. L&apos;interfaccia resta in italiano.
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1">
              {languageOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex h-11 cursor-pointer items-center justify-center rounded-xl text-[15px] font-medium text-muted transition has-checked:bg-surface has-checked:font-bold has-checked:text-ink has-checked:shadow-[0_1px_3px_rgba(0,0,0,0.12)] has-focus-visible:outline-2 has-focus-visible:outline-accent dark:has-checked:bg-line-strong"
                >
                  <input
                    type="radio"
                    name="trkLanguage"
                    value={option.value}
                    checked={settings.trackingLanguage === option.value}
                    onChange={() => updateSettings({ trackingLanguage: option.value })}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="text-[15px] font-bold">Tema</legend>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {themeOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-line bg-surface p-2 pb-2.5 text-sm font-medium transition has-checked:border-accent has-checked:font-bold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                >
                  <input
                    type="radio"
                    name="trkTheme"
                    value={option.value}
                    checked={settings.theme === option.value}
                    onChange={() => updateSettings({ theme: option.value })}
                    className="sr-only"
                  />
                  <span aria-hidden className={`flex h-14 w-full flex-col gap-[5px] rounded-[10px] p-[9px] ${option.preview}`}>
                    <span className={`h-1.5 w-[55%] rounded-full ${option.line}`} />
                    <span className={`h-1.5 w-[80%] rounded-full ${option.line}`} />
                    <span className="mt-auto h-2.5 w-[30%] rounded bg-accent" />
                  </span>
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <p className="text-xs leading-relaxed text-muted">
            Impostazioni e pacchi restano salvati solo in questo browser. Le traduzioni sono di DeepL.
          </p>
        </div>
      </dialog>
    </>
  );
}
