interface LoadingCardProps {
  title: string;
  detail: string;
  /** 0–1: avanzamento dei tentativi di polling. */
  progress: number;
}

export function LoadingCard({ title, detail, progress }: LoadingCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-[22px] border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-5 animate-spin" aria-hidden>
            <path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-bold text-ink">{title}</p>
          <p className="mt-0.5 text-[13px] text-muted">{detail}</p>
        </div>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${Math.max(12, Math.round(progress * 100))}%` }}
        />
      </div>
      <div className="flex flex-col gap-2.5" aria-hidden>
        <div className="h-4 w-[45%] animate-pulse rounded-md bg-surface-2" />
        <div className="h-3 w-[85%] animate-pulse rounded-md bg-surface-2" />
        <div className="h-3 w-[65%] animate-pulse rounded-md bg-surface-2" />
      </div>
    </section>
  );
}

export function ErrorCard({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <section role="alert" className="flex gap-3 rounded-[22px] bg-tone-red-soft p-[18px]">
      <svg viewBox="0 0 20 20" fill="currentColor" className="mt-px size-[22px] shrink-0 text-tone-red" aria-hidden>
        <path
          fillRule="evenodd"
          d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
          clipRule="evenodd"
        />
      </svg>
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <p className="text-[15px] font-bold text-tone-red">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">{message}</p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="h-10 self-start rounded-xl border border-tone-red/30 px-4 text-sm font-semibold text-tone-red transition hover:bg-surface/50"
          >
            Riprova
          </button>
        )}
      </div>
    </section>
  );
}

export function ConfirmInline({
  question,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div role="group" aria-label={question} className="flex items-center gap-2 rounded-2xl bg-tone-red-soft py-2.5 pr-2.5 pl-3.5">
      <span className="flex-1 text-sm font-semibold text-tone-red">{question}</span>
      <button
        type="button"
        onClick={onCancel}
        className="h-9 rounded-[10px] px-3 text-sm font-semibold text-ink transition hover:bg-surface/60"
      >
        Annulla
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className="h-9 rounded-[10px] bg-danger-fill px-3.5 text-sm font-bold text-white transition hover:brightness-110"
      >
        {confirmLabel}
      </button>
    </div>
  );
}
