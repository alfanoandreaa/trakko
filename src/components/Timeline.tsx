import { formatEventDateTime, formatEventLocation } from "@/lib/formatters";
import type { TrackEvent } from "@/lib/trackTypes";

interface TimelineProps {
  events: TrackEvent[];
  showCarrier: boolean;
  /** Restituisce il testo da mostrare (tradotto o originale). */
  getDescription: (text: string) => string;
}

export function Timeline({ events, showCarrier, getDescription }: TimelineProps) {
  return (
    <ol className="relative">
      {events.map((event, index) => {
        const { date, time } = formatEventDateTime(event);
        const isLatest = index === 0;
        const isLast = index === events.length - 1;
        const location = formatEventLocation(event.location);

        return (
          <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
            <div className="relative flex w-4 shrink-0 justify-center">
              {!isLast && (
                <span className="absolute top-4 bottom-[-0.25rem] w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden />
              )}
              <span
                className={`relative mt-1.5 size-3 rounded-full ring-4 ${
                  isLatest
                    ? "bg-orange-500 ring-orange-500/20"
                    : "bg-zinc-300 ring-transparent dark:bg-zinc-700"
                }`}
                aria-hidden
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
                <time dateTime={event.timeIso ?? undefined}>
                  {date}
                  {time && <> · {time}</>}
                </time>
              </p>
              <p
                className={`mt-0.5 text-sm leading-relaxed break-words ${
                  isLatest ? "font-semibold text-zinc-900 dark:text-zinc-50" : "text-zinc-700 dark:text-zinc-300"
                }`}
              >
                {getDescription(event.description)}
              </p>
              {(location || (showCarrier && event.carrierName)) && (
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {location}
                  {location && showCarrier && event.carrierName && " · "}
                  {showCarrier && event.carrierName}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
