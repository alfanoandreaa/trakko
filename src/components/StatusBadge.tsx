import { StatusGlyph } from "@/components/Icons";
import { formatStatusLabel, statusStyles, toneClasses } from "@/lib/formatters";
import type { MainStatus } from "@/lib/trackTypes";
import type { TrackingLanguage } from "@/lib/translationTypes";

interface StatusProps {
  /** null = nessun dato ancora (codice appena registrato). */
  status: MainStatus | null;
  hasEvents: boolean;
  language: TrackingLanguage;
}

export function StatusBadge({ status, hasEvents, language, size = "md" }: StatusProps & { size?: "sm" | "md" }) {
  const effectiveStatus = status ?? "NotFound";
  const tone = toneClasses[statusStyles[effectiveStatus].tone];
  const sizeClass = size === "sm" ? "h-6 px-2.5 text-xs" : "h-[26px] px-2.5 text-[13px]";

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold whitespace-nowrap ${sizeClass} ${tone.soft} ${tone.ink}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {formatStatusLabel(effectiveStatus, language, hasEvents)}
    </span>
  );
}

/** Riquadro con l'icona dello stato, usato nelle card. */
export function StatusTile({ status }: { status: MainStatus | null }) {
  const style = statusStyles[status ?? "NotFound"];
  const tone = toneClasses[style.tone];
  return (
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone.soft} ${tone.ink}`}>
      <StatusGlyph icon={style.icon} />
    </span>
  );
}
