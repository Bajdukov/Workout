"use client";

import { useEffect, useRef } from "react";

export default function ConfirmDialog({ message, onCancel, onConfirm }: { message: string; onCancel: () => void; onConfirm: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); onCancel(); }} aria-labelledby="confirm-title" className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-[#edf2f7] backdrop:bg-black/70">
    <h2 id="confirm-title" className="font-black">Подтверди действие</h2>
    <p className="mt-2 text-sm text-muted">{message}</p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button autoFocus onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">Отмена</button>
      <button onClick={onConfirm} className="rounded-xl bg-red-900 px-4 py-2 text-sm font-bold text-white">Подтвердить</button>
    </div>
  </dialog>;
}
