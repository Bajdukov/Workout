"use client";

import { useEffect, useId, useRef } from "react";

export default function ConfirmDialog({ message, onCancel, onConfirm }: { message: string; onCancel: () => void; onConfirm: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      queueMicrotask(() => {
        if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected) {
          opener.focus({ preventScroll: true });
        }
      });
    };
  }, []);

  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); onCancel(); }} aria-labelledby={titleId} aria-describedby={`${titleId}-message`} className="confirm-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-[var(--text-primary)] shadow-card backdrop:bg-black/70">
    <h2 id={titleId} className="font-black">Подтверди действие</h2>
    <p id={`${titleId}-message`} className="mt-2 break-words text-sm leading-relaxed text-muted">{message}</p>
    <div className="mt-5 grid grid-cols-[1fr_1.4fr] gap-2 sm:flex sm:flex-wrap sm:justify-end">
      <button autoFocus onClick={onCancel} className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm">Отмена</button>
      <button onClick={onConfirm} className="min-h-11 rounded-xl bg-red-900 px-4 py-2 text-sm font-bold text-white">Подтвердить</button>
    </div>
  </dialog>;
}
