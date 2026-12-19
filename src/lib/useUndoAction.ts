"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type UndoAction = { id: number; message: string; run: () => Promise<void> };
const UNDO_TIMEOUT_MS = 10_000;

export function useUndoAction() {
  const [action, setAction] = useState<UndoAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const operation = useRef(0);

  const clearTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const dismiss = useCallback(() => {
    operation.current += 1;
    clearTimer();
    setAction(null);
    setBusy(false);
    setError("");
  }, [clearTimer]);

  const offer = useCallback((message: string, run: () => Promise<void>) => {
    clearTimer();
    const id = ++operation.current;
    setAction({ id, message, run });
    setBusy(false);
    setError("");
    timer.current = setTimeout(() => {
      if (operation.current !== id) return;
      setAction(null);
      setError("");
      timer.current = null;
    }, UNDO_TIMEOUT_MS);
  }, [clearTimer]);

  const undo = useCallback(async () => {
    if (!action || busy) return;
    const actionId = action.id;
    const operationId = ++operation.current;
    clearTimer();
    setBusy(true);
    setError("");
    try {
      await action.run();
      if (operation.current === operationId) setAction(null);
    } catch (reason) {
      if (operation.current === operationId) {
        setError(reason instanceof Error ? reason.message : "Не удалось восстановить запись. Попробуй ещё раз.");
      }
    } finally {
      if (operation.current === operationId) setBusy(false);
    }
  }, [action, busy, clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  return { action, busy, error, offer, undo, dismiss };
}

export async function restoreRequest(url: string, body: unknown) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Не удалось восстановить запись. Проверь соединение и попробуй ещё раз.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Не удалось восстановить запись. Попробуй ещё раз.");
  return data;
}
