"use client";

import { useEffect } from "react";

import { CloseIcon } from "@/components/Icons";

export interface ToastMessage {
  id: number;
  /** Parte in grassetto, es. il nome del pacco. */
  title?: string;
  message: string;
  tone: "success" | "error";
}

const toastDurationMs = 4_500;

export function Toasts({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: number) => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))]"
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function Toast({ toast, onDismiss }: { toast: ToastMessage; onDismiss: (id: number) => void }) {
  useEffect(() => {
    const timeoutId = window.setTimeout(() => onDismiss(toast.id), toastDurationMs);
    return () => window.clearTimeout(timeoutId);
  }, [toast.id, onDismiss]);

  return (
    <div
      role="status"
      className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[18px] bg-ink py-3 pr-2 pl-4 text-paper shadow-[0_12px_32px_rgba(0,0,0,0.22)]"
    >
      {toast.tone === "success" ? (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1e3a2a] text-[#7dd3a0] dark:bg-[#d7f0e0] dark:text-[#15803d]">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
      ) : (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-danger-fill text-sm font-bold text-white" aria-hidden>
          !
        </span>
      )}
      <p className="min-w-0 flex-1 text-sm leading-snug">
        {toast.title && <strong>{toast.title}</strong>} {toast.message}
      </p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Chiudi avviso"
        className="flex size-9 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:opacity-100"
      >
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}
