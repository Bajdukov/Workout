"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

export default function EditorDialog({ title, onClose, busy, children, footer }: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    const viewport = window.visualViewport;
    const mobile = window.matchMedia("(max-width: 639px)");
    let frame = 0;

    function fitVisibleViewport() {
      if (!element || !viewport || !mobile.matches) return;
      element.style.setProperty("--editor-top", `${viewport.offsetTop}px`);
      element.style.setProperty("--editor-left", `${viewport.offsetLeft}px`);
      element.style.setProperty("--editor-width", `${viewport.width}px`);
      element.style.setProperty("--editor-height", `${viewport.height}px`);
    }

    function keepFieldVisible() {
      fitVisibleViewport();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        const scrollArea = body.current;
        if (!mobile.matches || !scrollArea || !(field instanceof HTMLElement) || !scrollArea.contains(field)) return;
        const bounds = scrollArea.getBoundingClientRect();
        const control = field.getBoundingClientRect();
        if (control.bottom > bounds.bottom || control.top < bounds.top) {
          field.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      });
    }

    fitVisibleViewport();
    element?.showModal();
    viewport?.addEventListener("resize", keepFieldVisible);
    viewport?.addEventListener("scroll", fitVisibleViewport);
    return () => {
      viewport?.removeEventListener("resize", keepFieldVisible);
      viewport?.removeEventListener("scroll", fitVisibleViewport);
      cancelAnimationFrame(frame);
      element?.close();
      // When a discard confirmation also closes, native focus restoration can fall back to the body.
      queueMicrotask(() => {
        if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected) {
          opener.focus({ preventScroll: true });
        }
      });
    };
  }, []);

  return <dialog
    ref={dialog}
    aria-labelledby={titleId}
    onCancel={event => {
      event.preventDefault();
      if (!busy) onClose();
    }}
    className="editor-dialog m-auto w-full max-w-3xl overflow-hidden bg-white p-0 text-[var(--text-primary)] shadow-card backdrop:bg-black/70 sm:w-[calc(100%-1rem)] sm:rounded-3xl sm:border sm:border-slate-200"
  >
    <header className="editor-dialog-header flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 sm:px-6 sm:py-3">
      <h2 id={titleId} className="min-w-0 break-words font-black sm:text-lg">{title}</h2>
      <button type="button" disabled={busy} onClick={onClose} className="min-h-11 shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-muted">Закрыть ×</button>
    </header>
    <div ref={body} className="editor-dialog-body min-h-0 min-w-0 flex-auto overflow-y-auto overscroll-contain px-3 py-4 sm:px-6">
      {children}
    </div>
    {footer && <footer className="editor-dialog-footer shrink-0 border-t border-slate-200 bg-slate-50 px-3 py-3 sm:px-6">{footer}</footer>}
  </dialog>;
}
