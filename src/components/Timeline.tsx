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
    <ol>
      {events.map((event, index) => {
        const { date, time } = formatEventDateTime(event);
        const isLatest = index === 0;
        const isLast = index === events.length - 1;
        const location = formatEventLocation(event.location);

        return (
          <li key={event.id} className="flex gap-3.5">
            <div className="flex w-3.5 shrink-0 flex-col items-center" aria-hidden>
              <span
                className={`mt-1 size-3 rounded-full ${isLatest ? "bg-accent ring-4 ring-accent/20" : "bg-faint"}`}
              />
              {!isLast && <span className="mt-1.5 w-0.5 flex-1 bg-faint" />}
            </div>
            <div className="min-w-0 flex-1 pb-[18px]">
              <p className="text-xs font-medium text-muted tabular-nums">
                <time dateTime={event.timeIso ?? undefined}>
                  {date}
                  {time && <> · {time}</>}
                </time>
              </p>
              <p
                className={`mt-[3px] text-[15px] leading-snug break-words ${
                  isLatest ? "font-bold text-ink" : "text-ink-2"
                }`}
              >
                {getDescription(event.description)}
              </p>
              {(location || (showCarrier && event.carrierName)) && (
                <p className="mt-0.5 text-[13px] text-muted">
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
