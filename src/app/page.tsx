import { Suspense } from "react";

import { SettingsButton } from "@/components/SettingsButton";
import { Tracker, TrackerFallback } from "@/components/Tracker";

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-orange-500 text-white shadow-sm" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5">
              <path strokeLinejoin="round" d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
              <path strokeLinejoin="round" d="m3 8 9 5 9-5M12 13v8" />
            </svg>
          </span>
          <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Trakko</span>
        </div>
        <SettingsButton />
      </header>

      <main className="flex-1 pt-6 pb-12 sm:pt-12">
        <Suspense fallback={<TrackerFallback />}>
          <Tracker />
        </Suspense>
      </main>

      <footer className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-500">
        Dati di tracciamento forniti da 17TRACK · Traduzioni di DeepL.
      </footer>
    </div>
  );
}
