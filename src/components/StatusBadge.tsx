import { formatStatusLabel, statusStyles } from "@/lib/formatters";
import type { MainStatus } from "@/lib/trackTypes";
import type { TrackingLanguage } from "@/lib/translationTypes";

interface StatusBadgeProps {
  /** null = nessun dato ancora (codice appena registrato). */
  status: MainStatus | null;
  hasEvents: boolean;
  language: TrackingLanguage;
  size?: "sm" | "md";
}

export function StatusBadge({ status, hasEvents, language, size = "md" }: StatusBadgeProps) {
  const effectiveStatus = status ?? "NotFound";
  const style = statusStyles[effectiveStatus];
  const sizeClass = size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm";

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset ${sizeClass} ${style.className}`}
    >
      <span className={`size-1.5 rounded-full ${style.dotClassName}`} aria-hidden />
      {formatStatusLabel(effectiveStatus, language, hasEvents)}
    </span>
  );
}
