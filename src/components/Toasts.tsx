"use client";

import { useEffect } from "react";

import { CheckCircleIcon, CloseIcon } from "@/components/Icons";

export interface ToastMessage {
  id: number;
  message: string;
  tone: "success" | "error";
}

const toastDurationMs = 4_500;

export function Toasts({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: number) => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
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
      className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900"
    >
      {toast.tone === "success" ? (
        <CheckCircleIcon className="size-5 shrink-0 text-emerald-400 dark:text-emerald-600" />
      ) : (
        <span className="size-2 shrink-0 rounded-full bg-red-500" aria-hidden />
      )}
      <p className="min-w-0 flex-1">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Chiudi notifica"
        className="-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:opacity-100"
      >
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}
