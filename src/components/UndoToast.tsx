"use client";

import type { UndoAction } from "@/lib/useUndoAction";

export default function UndoToast({ action, busy, error, onUndo, onDismiss, inline = false }: {
  action: UndoAction | null;
  busy: boolean;
  error: string;
  onUndo: () => void;
  onDismiss: () => void;
  inline?: boolean;
}) {
  if (!action) return null;
  return <div className={inline ? "undo-bar" : "undo-toast"} role="status" aria-live="polite">
    <div className="min-w-0 flex-1">
      <p className="break-words text-sm font-bold">{action.message}</p>
      {error && <p role="alert" className="alert-error mt-2 break-words rounded-lg px-3 py-2 text-xs">{error}</p>}
    </div>
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" disabled={busy} onClick={onUndo} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-forest px-4 py-2 text-sm font-bold text-white">
        {busy ? "Восстанавливаем…" : "Отменить"}
      </button>
      <button type="button" disabled={busy} onClick={onDismiss} aria-label="Скрыть уведомление об отмене" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-xl text-muted">×</button>
    </div>
  </div>;
}
