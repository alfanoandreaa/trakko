import { Spinner } from "@/components/Icons";

export function LoadingCard({ message }: { message: string }) {
  return (
    <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">
        <Spinner className="text-orange-500" />
        {message}
      </div>
      <div className="mt-5 space-y-3" aria-hidden>
        <div className="h-5 w-1/3 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-2/3 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-1/2 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

export function ErrorCard({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 size-5 shrink-0" aria-hidden>
        <path
          fillRule="evenodd"
          d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
          clipRule="evenodd"
        />
      </svg>
      <p className="leading-relaxed">{message}</p>
    </div>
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
    <div
      role="group"
      aria-label={question}
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-red-50 px-3 py-2 dark:bg-red-950/40"
    >
      <span className="text-sm font-medium text-red-800 dark:text-red-300">{question}</span>
      <span className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-white dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Annulla
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-full bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-red-700"
        >
          {confirmLabel}
        </button>
      </span>
    </div>
  );
}
