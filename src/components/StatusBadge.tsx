import { statusStyles } from "@/lib/formatters";
import type { MainStatus } from "@/lib/trackTypes";

interface StatusBadgeProps {
  status: MainStatus;
  size?: "sm" | "md";
}

export function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  const style = statusStyles[status];
  const sizeClass = size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${sizeClass} ${style.className}`}
    >
      <span className={`size-1.5 rounded-full ${style.dotClassName}`} aria-hidden />
      {style.label}
    </span>
  );
}
