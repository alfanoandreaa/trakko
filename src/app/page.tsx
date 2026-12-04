import { Suspense } from "react";

import { Tracker, TrackerFallback } from "@/components/Tracker";

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
      <Suspense fallback={<TrackerFallback />}>
        <Tracker />
      </Suspense>

      <footer className="px-5 pt-1 pb-7 text-center text-xs text-muted">
        Dati di tracciamento 17TRACK · Traduzioni DeepL
      </footer>
    </div>
  );
}
