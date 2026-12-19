"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { dayKey, parseDay, shiftDay } from "@/lib/dates";
import { MEALS, NUTRIENTS as GOAL_FIELDS, nutritionTotals, type Totals } from "@/lib/nutrition";
import ConfirmDialog from "./ConfirmDialog";
import DiaryHeader from "./DiaryHeader";
import NutritionSummary from "./NutritionSummary";
import UndoToast from "./UndoToast";
import { restoreRequest, useUndoAction } from "@/lib/useUndoAction";

type Product = {
  id: string;
  name: string;
  brand: string;
  calories100g: number;
  protein100g: number;
  fat100g: number;
  carbs100g: number;
  source: string;
  barcode?: string;
  imageUrl?: string;
  servingGram?: number | null;
  createdAt?: string;
  updatedAt?: string;
};

type Entry = {
  id: string;
  meal: string;
  grams: number;
  productName: string;
  calories100g: number;
  protein100g: number;
  fat100g: number;
  carbs100g: number;
  productId?: string | null;
  date?: string;
  createdAt?: string;
};

const emptyCustom = { name: "", brand: "", calories: "", protein: "", fat: "", carbs: "" };
const emptyGoal = { protein: "", fat: "", carbs: "" };
const MACRO_FIELDS = GOAL_FIELDS.filter(field => field.key !== "calories");
const PRODUCT_PREVIEW_LIMIT = 50;
const formatNumber = (value: number) => value.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const normalizeSearch = (value: string) => value.trim().toLocaleLowerCase("ru-RU").replaceAll("ё", "е");

export default function NutritionDiary() {
  const [date, setDate] = useState(() => dayKey());
  const dateRef = useRef(date);
  dateRef.current = date;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [meal, setMeal] = useState("Завтрак");
  const [grams, setGrams] = useState("100");
  const [selected, setSelected] = useState<Product | null>(null);
  const [custom, setCustom] = useState(emptyCustom);
  const [showCustom, setShowCustom] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingDay, setLoadingDay] = useState(true);
  const [dayError, setDayError] = useState("");
  const [dayReload, setDayReload] = useState(0);
  const [savingProduct, setSavingProduct] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [revision, setRevision] = useState(0);
  const [confirmation, setConfirmation] = useState<{ message: string; run: () => void } | null>(null);
  const { action: undoAction, busy: undoBusy, error: undoError, offer: offerUndo, undo: undoDelete, dismiss: dismissUndo } = useUndoAction();
  const [error, setError] = useState("");
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryDate, setEntryDate] = useState("");
  const [savingEntry, setSavingEntry] = useState(false);
  const [entryError, setEntryError] = useState("");
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [goal, setGoal] = useState<Totals | null>(null);
  const [goalForm, setGoalForm] = useState(emptyGoal);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalError, setGoalError] = useState("");

  const protein = Number(goalForm.protein);
  const fat = Number(goalForm.fat);
  const carbs = Number(goalForm.carbs);
  const goalCalories = 4 * protein + 9 * fat + 4 * carbs;
  const validMacros = [protein, fat, carbs].every(value => Number.isFinite(value) && value >= 0);
  const showGoalCalories = validMacros && Number.isFinite(goalCalories) && MACRO_FIELDS.some(({ key }) => goalForm[key].trim());

  useEffect(() => { void loadFoods(); void loadGoals(); }, []);

  useEffect(() => {
    const request = new AbortController();
    setEntries([]);
    setDayError("");
    setLoadingDay(Boolean(date));
    if (parseDay(date)) {
      fetch(`/api/nutrition?date=${date}`, { signal: request.signal })
        .then(async response => {
          if (!response.ok) throw new Error();
          const data = await response.json();
          if (!request.signal.aborted) setEntries(data.entries);
        })
        .catch(() => { if (!request.signal.aborted) setDayError("Не удалось загрузить записи за день."); })
        .finally(() => { if (!request.signal.aborted) setLoadingDay(false); });
    } else {
      setLoadingDay(false);
    }
    return () => request.abort();
  }, [date, dayReload]);

  async function loadFoods() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/foods", { signal: AbortSignal.timeout(15000) });
      const data = await response.json();
      if (response.ok) {
        setProducts(data.products);
      } else {
        setError(data.error || "Не удалось выполнить поиск в локальной базе.");
      }
    } catch {
      setError("Не удалось выполнить поиск в локальной базе.");
    } finally {
      setLoading(false);
    }
  }

  async function loadGoals() {
    try {
      const response = await fetch("/api/nutrition-goals");
      if (!response.ok) throw new Error();
      setGoal((await response.json()).goal);
    } catch {
      setGoalError("Не удалось загрузить цели питания.");
    }
  }

  async function saveGoals() {
    if (savingGoal) return;
    setGoalError("");
    if (!validMacros || MACRO_FIELDS.some(({ key }) => !goalForm[key].trim())) {
      setGoalError("Заполни белки, жиры и углеводы числами от нуля.");
      return;
    }
    if (!Number.isFinite(goalCalories)) {
      setGoalError("Указанные значения БЖУ слишком велики для расчёта калорий.");
      return;
    }
    setSavingGoal(true);
    try {
      const response = await fetch("/api/nutrition-goals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calories: goalCalories, protein, fat, carbs }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setGoal(data.goal);
      setShowGoalForm(false);
      setNotice("Цели питания сохранены.");
    } catch {
      setGoalError("Не удалось сохранить цели. Попробуй ещё раз.");
    } finally {
      setSavingGoal(false);
    }
  }

  function closeEntry() {
    setSelected(null);
    setEditingEntryId(null);
    setEntryError("");
  }

  function chooseDay(next: string) {
    if (savingEntry || next === date) return;
    closeEntry();
    setLoadingDay(Boolean(next));
    setDate(next);
  }

  async function addEntry() {
    setEntryError("");
    const amount = Number(grams);
    const targetDate = editingEntryId ? entryDate : date;
    if (!parseDay(targetDate) || !Number.isFinite(amount) || amount <= 0) {
      setEntryError("Укажи дату и количество граммов больше нуля.");
      return;
    }
    if (!selected || savingEntry || loadingDay || dayError) return;
    setSavingEntry(true);
    try {
      const response = await fetch(editingEntryId ? `/api/nutrition/${editingEntryId}` : "/api/nutrition", {
        method: editingEntryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: targetDate, meal, grams: amount, productId: editingEntryId ? undefined : selected.id }),
      });
      const data = await response.json();
      if (!response.ok) { setEntryError(data.error || "Не удалось сохранить запись."); return; }
      if (!editingEntryId) setEntries(current => [...current, data.entry]);
      else if (targetDate === date) setEntries(current => current.map(entry => entry.id === editingEntryId ? data.entry : entry));
      else setEntries(current => current.filter(entry => entry.id !== editingEntryId));
      closeEntry();
      setRevision(current => current + 1);
      setNotice("Запись питания сохранена.");
    } catch {
      setEntryError("Не удалось сохранить запись. Попробуй ещё раз.");
    } finally {
      setSavingEntry(false);
    }
  }

  async function addCustomProduct() {
    if (savingProduct) return;
    setError("");
    if (custom.name.trim().length < 2) { setError("Введи название продукта (минимум 2 символа)."); return; }
    if ([custom.calories, custom.protein, custom.fat, custom.carbs].some(value => value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0)) { setError("Заполни калории и БЖУ числами от нуля. Для нулевого значения введи 0."); return; }

    setSavingProduct(true);
    try {
      const response = await fetch(editingProductId ? `/api/foods/${editingProductId}` : "/api/foods", {
        method: editingProductId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: custom.name, brand: custom.brand, calories100g: custom.calories, protein100g: custom.protein, fat100g: custom.fat, carbs100g: custom.carbs }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Не удалось сохранить продукт."); return; }
      const product: Product = data.product;
      setProducts(current => [product, ...current.filter(item => item.id !== product.id)].sort((a, b) => a.name.localeCompare(b.name, "ru")));
      setSelected(current => current?.id === product.id ? product : current);
      setEditingProductId(null);
      setCustom(emptyCustom);
      setShowCustom(false);
      setQuery(product.name);
      setNotice("Продукт сохранён.");
    } catch {
      setError("Не удалось сохранить продукт. Попробуй ещё раз.");
    } finally {
      setSavingProduct(false);
    }
  }

  async function deleteEntry(entry: Entry) {
    const targetDate = date;
    setActionError("");
    setNotice("");
    try {
      const response = await fetch(`/api/nutrition/${entry.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.entry) throw new Error();
      const snapshot: Entry = data.entry;
      setEntries(current => current.filter(item => item.id !== snapshot.id));
      if (editingEntryId === snapshot.id) closeEntry();
      setRevision(current => current + 1);
      offerUndo(`Запись «${snapshot.productName}» удалена из дневника.`, async () => {
        const restoredData = await restoreRequest("/api/nutrition", { restore: true, ...snapshot, date: targetDate });
        const restored: Entry = restoredData.entry;
        if (dateRef.current === targetDate) {
          setEntries(current => [...current.filter(item => item.id !== restored.id), restored]);
          setRevision(current => current + 1);
        }
        setNotice("Запись питания восстановлена.");
      });
    } catch { setActionError("Не удалось удалить запись питания. Попробуй ещё раз."); }
  }

  async function deleteProduct(product: Product) {
    setError("");
    setActionError("");
    setNotice("");
    try {
      const response = await fetch(`/api/foods/${product.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.product) throw new Error();
      const snapshot: Product = data.product;
      const entryIds: string[] = Array.isArray(data.entryIds) ? data.entryIds : [];
      setProducts(current => current.filter(item => item.id !== snapshot.id));
      setEntries(current => current.map(entry => entryIds.includes(entry.id) ? { ...entry, productId: null } : entry));
      setSelected(current => current?.id === snapshot.id ? null : current);
      if (editingProductId === snapshot.id) { setEditingProductId(null); setShowCustom(false); }
      offerUndo(`Продукт «${snapshot.name}» удалён из каталога.`, async () => {
        const restoredData = await restoreRequest("/api/foods", { restore: true, ...snapshot, entryIds });
        const restored: Product = restoredData.product;
        const restoredEntryIds: string[] = Array.isArray(restoredData.entryIds) ? restoredData.entryIds : [];
        setProducts(current => [restored, ...current.filter(item => item.id !== restored.id)].sort((a, b) => a.name.localeCompare(b.name, "ru")));
        setEntries(current => current.map(entry => restoredEntryIds.includes(entry.id) ? { ...entry, productId: restored.id } : entry));
        setNotice("Продукт восстановлен.");
      });
    } catch { setError("Не удалось удалить продукт."); }
  }

  const totals = nutritionTotals(entries);
  const amount = Number(grams);
  const preview = selected && Number.isFinite(amount) && amount > 0 ? nutritionTotals([{ ...selected, grams: amount }]) : null;
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(() => {
    const queryKey = normalizeSearch(deferredQuery);
    return products.filter(product => normalizeSearch(`${product.name} ${product.brand ?? ""}`).includes(queryKey));
  }, [products, deferredQuery]);
  const visibleProducts = results.slice(0, PRODUCT_PREVIEW_LIMIT);
  const searchPending = query !== deferredQuery;
  const mealGroups = [...new Set([...MEALS, ...entries.map(entry => entry.meal)])]
    .map(mealName => ({ mealName, items: entries.filter(entry => entry.meal === mealName) }))
    .filter(group => group.items.length > 0);

  return <main className="app-main min-h-screen">
    <DiaryHeader title="Дневник питания" page="/nutrition" />
    <UndoToast action={undoAction} busy={undoBusy} error={undoError} onUndo={() => void undoDelete()} onDismiss={dismissUndo} />
    <div className="page-container mx-auto max-w-6xl">
      {confirmation && <ConfirmDialog message={confirmation.message} onCancel={() => setConfirmation(null)} onConfirm={() => { setConfirmation(null); confirmation.run(); }} />}
      {notice && <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-mint px-4 py-2 text-sm text-forest"><p role="status">{notice}</p><button type="button" aria-label="Скрыть уведомление" onClick={() => setNotice("")} className="min-h-11 min-w-11 shrink-0 rounded-lg">×</button></div>}
      {actionError && <div className="alert-error mt-4 flex items-center justify-between gap-2 rounded-xl px-4 py-2 text-sm"><p role="alert">{actionError}</p><button type="button" aria-label="Скрыть ошибку" onClick={() => setActionError("")} className="min-h-11 min-w-11 shrink-0 rounded-lg">×</button></div>}

      <div role="group" className="mt-6 grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-card sm:inline-flex sm:flex-nowrap sm:items-center" aria-label="Выбор даты дневника">
        <button type="button" aria-label="Предыдущий день" disabled={savingEntry} onClick={() => chooseDay(shiftDay(date, -1))} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-transparent bg-slate-50 px-3 py-2"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="m15 18-6-6 6-6" /></svg></button>
        <input aria-label="Дата дневника" disabled={savingEntry} value={date} onChange={event => chooseDay(event.target.value)} type="date" className="min-h-11 w-full min-w-0 rounded-xl border border-transparent bg-slate-50 px-3 py-2 text-base sm:w-48 sm:flex-none" />
        <button type="button" aria-label="Следующий день" disabled={savingEntry} onClick={() => chooseDay(shiftDay(date, 1))} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-transparent bg-slate-50 px-3 py-2"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="m9 18 6-6-6-6" /></svg></button>
        <button type="button" disabled={savingEntry || date === dayKey()} onClick={() => chooseDay(dayKey())} className="col-span-3 min-h-11 rounded-xl border border-transparent bg-mint px-3 py-2 text-sm font-bold text-forest sm:col-span-1">Сегодня</button>
      </div>

      <section className="mt-6" aria-labelledby="daily-nutrition">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="daily-nutrition" className="text-lg font-black">Итоги за день</h2>
          <button type="button" aria-expanded={showGoalForm} aria-controls="nutrition-goals-form" onClick={() => {
            setGoalForm(goal ? { protein: String(goal.protein), fat: String(goal.fat), carbs: String(goal.carbs) } : emptyGoal);
            setGoalError("");
            setShowGoalForm(open => !open);
          }} className="min-h-11 rounded-xl border border-forest px-3 py-2 text-sm font-bold text-forest">{goal ? "Изменить цели" : "Задать цели"}</button>
        </div>
        <div className="nutrition-totals mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {GOAL_FIELDS.map(({ key, label, unit }) => {
            const target = goal?.[key] ?? 0;
            const total = totals[key];
            return <div key={key} className="min-w-0 rounded-2xl bg-white p-4 shadow-card">
              <p className="text-sm text-muted">{label}</p>
              <p className="mt-1 break-words text-lg font-black">{formatNumber(total)} {unit}</p>
              {target > 0 && <>
                <p className="text-xs text-muted">Цель: {formatNumber(target)} {unit}</p>
                <progress aria-label={label} max={target} value={Math.min(total, target)} className="mt-2 h-2 w-full accent-[var(--chart-accent)]" />
                <p className="mt-1 text-xs text-muted">{total > target ? "Сверх цели" : "Осталось"}: {formatNumber(Math.abs(target - total))} {unit}</p>
              </>}
            </div>;
          })}
        </div>
        {showGoalForm && <form id="nutrition-goals-form" noValidate onSubmit={event => { event.preventDefault(); void saveGoals(); }} className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm leading-relaxed text-muted">Цели одинаковы для всех дней. Калории рассчитываются по БЖУ. Введи 0, чтобы отключить отдельную цель по БЖУ.</p>
          <fieldset disabled={savingGoal} className="mt-3 grid gap-3 sm:grid-cols-3">
            {MACRO_FIELDS.map(({ key, label, unit }) => <label key={key} className="grid min-w-0 gap-1 text-sm">
              {label}, {unit}
              <input type="number" inputMode="decimal" min="0" step="any" value={goalForm[key]} onChange={event => { const value = event.currentTarget.value; setGoalForm(current => ({ ...current, [key]: value })); }} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base" />
            </label>)}
          </fieldset>
          <p className="mt-4 text-sm">
            Цель по калориям:{" "}
            <output aria-label="Цель по калориям" className="font-bold text-forest">
              {showGoalCalories ? `${formatNumber(goalCalories)} ккал` : "—"}
            </output>
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button disabled={savingGoal} className="min-h-11 rounded-xl bg-forest px-4 py-2 font-bold text-white">{savingGoal ? "Сохраняем…" : "Сохранить цели"}</button>
            <button type="button" disabled={savingGoal} onClick={() => { setShowGoalForm(false); setGoalError(""); }} className="min-h-11 rounded-lg px-3 py-2 text-sm text-muted">Отмена</button>
          </div>
        </form>}
        {goalError && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{goalError}</p>}
      </section>

      <NutritionSummary date={date} revision={revision} />

      <div id="entry-editor" className="scroll-mt-4" />
      {selected && <section aria-labelledby="entry-editor-title" className="mt-5 rounded-2xl bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-forest">{editingEntryId ? "Редактирование записи" : "Выбранный продукт"}</p><h2 id="entry-editor-title" className="mt-1 break-words text-lg font-black">{selected.name}</h2></div>
          <button type="button" disabled={savingEntry} onClick={closeEntry} className="min-h-11 shrink-0 rounded-lg px-2 text-sm text-muted">Закрыть ×</button>
        </div>
        <fieldset disabled={savingEntry} className={`mt-4 grid gap-3 ${editingEntryId ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
          {editingEntryId && <label className="grid min-w-0 gap-1 text-sm text-muted">Дата записи<input aria-label="Дата записи" value={entryDate} onChange={event => setEntryDate(event.target.value)} type="date" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base text-[var(--text-primary)]" /></label>}
          <label className="grid min-w-0 gap-1 text-sm text-muted">Приём пищи
            <select aria-label="Приём пищи" value={meal} onChange={event => setMeal(event.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base">{MEALS.map(item => <option key={item}>{item}</option>)}</select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm text-muted">Количество, г
            <input aria-label="Граммы" value={grams} onChange={event => setGrams(event.target.value)} type="number" inputMode="decimal" min="0" step="any" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base" placeholder="Например, 100" />
          </label>
        </fieldset>
        {preview && <div className="mt-4">
          <p className="text-sm text-muted">На эту порцию:</p>
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {GOAL_FIELDS.map(({ key, unit, label }) => <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 break-words font-bold">{formatNumber(preview[key])} {unit}</dd></div>)}
          </dl>
        </div>}
        {entryError && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{entryError}</p>}
        <button type="button" disabled={savingEntry || loadingDay || !!dayError} onClick={addEntry} className="mt-4 min-h-11 w-full rounded-xl bg-forest px-4 py-3 font-bold text-white sm:w-auto">{savingEntry ? "Сохраняем…" : editingEntryId ? "Сохранить изменения" : "Добавить в дневник"}</button>
      </section>}

      <section className="mt-8" aria-labelledby="daily-entries-title">
        <h2 id="daily-entries-title" className="text-2xl font-black">Записи за день</h2>
        <div className="mt-4 space-y-4">
          {loadingDay && <p role="status" className="text-muted">Загружаем записи…</p>}
          {dayError && <div className="alert-error rounded-xl p-3"><p role="alert">{dayError}</p><button type="button" className="mt-2 min-h-11 rounded-lg px-2 text-sm font-bold" onClick={() => setDayReload(current => current + 1)}>Повторить загрузку</button></div>}
          {!loadingDay && !dayError && entries.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-muted">
            <p>{date ? "Пока ничего не записано." : "Выбери дату дневника."}</p>
            {date && <a href="#product-catalog" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-forest px-4 py-2 text-sm font-bold text-forest">Перейти к продуктам</a>}
          </div>}
          {mealGroups.map(({ mealName, items }) => <section key={mealName} aria-label={mealName} className="space-y-2">
            <h3 className="font-bold text-forest">{mealName} · {Math.round(nutritionTotals(items).calories)} ккал</h3>
            {items.map(entry => <article key={entry.id} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0"><h4 className="break-words font-black">{entry.productName}</h4><p className="mt-1 text-sm leading-relaxed text-muted">{formatNumber(entry.grams)} г · {Math.round(entry.calories100g * entry.grams / 100)} ккал · Б {formatNumber(entry.protein100g * entry.grams / 100)} г · Ж {formatNumber(entry.fat100g * entry.grams / 100)} г · У {formatNumber(entry.carbs100g * entry.grams / 100)} г</p></div>
              <div className="nutrition-actions grid min-w-0 shrink-0 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-2 sm:flex">
                <button type="button" disabled={savingEntry} onClick={() => {
                  setMeal(entry.meal);
                  setGrams(String(entry.grams));
                  setEntryDate(date);
                  setEntryError("");
                  setSelected({ id: entry.id, name: entry.productName, brand: "", calories100g: entry.calories100g, protein100g: entry.protein100g, fat100g: entry.fat100g, carbs100g: entry.carbs100g, source: "" });
                  setEditingEntryId(entry.id);
                  window.location.hash = "entry-editor";
                }} className="min-h-11 rounded-lg border border-forest px-3 py-2 text-sm font-bold text-forest">Редактировать</button>
                <button type="button" disabled={savingEntry} onClick={() => setConfirmation({ message: "Удалить запись из дневника?", run: () => void deleteEntry(entry) })} className="min-h-11 rounded-lg px-3 py-2 text-sm font-bold text-red-400 hover:bg-red-500/10">Удалить</button>
              </div>
            </article>)}
          </section>)}
        </div>
      </section>

      <section id="product-catalog" aria-labelledby="product-catalog-title" className="mt-8 scroll-mt-4 rounded-2xl bg-white p-4 shadow-card sm:p-5">
        <h2 id="product-catalog-title" className="text-lg font-black">Локальная база продуктов</h2>
        <p className="mt-1 text-sm text-muted">Выбери продукт, чтобы добавить порцию в дневник.</p>
        <input type="search" aria-label="Поиск по названию или бренду" value={query} onChange={event => setQuery(event.target.value)} className="mt-4 min-h-11 w-full rounded-xl border border-slate-200 px-4 py-3 text-base" placeholder="Название или бренд" />
        {searchPending && <p role="status" className="mt-3 text-sm text-muted">Обновляем результаты…</p>}
        {loading && <p role="status" className="mt-3 text-sm text-muted">Загружаем продукты…</p>}
        {error && !loading && <button type="button" onClick={loadFoods} className="mt-3 min-h-11 rounded-lg px-2 text-sm font-bold text-forest">{products.length ? "Повторить загрузку" : "Обновить список продуктов"}</button>}
        {error && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{error}</p>}
        {!loading && !error && !searchPending && results.length === 0 && <p className="mt-4 text-sm text-muted">Продукты не найдены. Можно добавить свой продукт вручную.</p>}

        <div id="product-editor" className="mt-4 scroll-mt-4">
          {!showCustom && <button type="button" onClick={() => { setCustom(emptyCustom); setEditingProductId(null); setShowCustom(true); }} className="min-h-11 rounded-lg px-2 text-sm font-bold text-forest">+ Ввести свой продукт</button>}
          {showCustom && <form noValidate onSubmit={event => { event.preventDefault(); void addCustomProduct(); }} className="rounded-xl border border-slate-200 p-4">
            <h3 className="font-bold">{editingProductId ? "Редактирование продукта" : "Новый продукт"}</h3>
            <p className="mt-1 text-sm text-muted">Питательность указывается на 100 г.</p>
            <fieldset disabled={savingProduct} className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1 text-sm">Название<input required minLength={2} maxLength={150} value={custom.name} onChange={event => setCustom({ ...custom, name: event.target.value })} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base" /></label>
              <label className="grid min-w-0 gap-1 text-sm">Бренд (необязательно)<input maxLength={100} value={custom.brand} onChange={event => setCustom({ ...custom, brand: event.target.value })} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base" /></label>
              {GOAL_FIELDS.map(({ key, label, unit }) => <label key={key} className="grid min-w-0 gap-1 text-sm">{label}, {unit}<input required value={custom[key]} onChange={event => { const value = event.currentTarget.value; setCustom(current => ({ ...current, [key]: value })); }} type="number" inputMode="decimal" min="0" step="any" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base" /></label>)}
            </fieldset>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button disabled={savingProduct || loading} className="min-h-11 rounded-xl bg-forest px-4 py-2 font-bold text-white">{savingProduct ? "Сохраняем…" : editingProductId ? "Сохранить изменения" : "Сохранить продукт"}</button>
              <button type="button" disabled={savingProduct} onClick={() => { setEditingProductId(null); setShowCustom(false); setError(""); }} className="min-h-11 rounded-lg px-3 py-2 text-sm text-muted">Отмена</button>
            </div>
          </form>}
        </div>

        {!loading && !error && results.length > 0 && <p className="mt-4 text-sm text-muted">{results.length > PRODUCT_PREVIEW_LIMIT ? `Показаны первые ${PRODUCT_PREVIEW_LIMIT} из ${results.length}. Уточни поиск, чтобы увидеть остальные.` : `Найдено продуктов: ${results.length}`}</p>}
        <ul className="mt-4 grid gap-3 md:grid-cols-2">{visibleProducts.map(product => <li key={product.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 p-4">
          <div className="min-w-0"><p className="break-words font-bold">{product.name}</p><p className="mt-1 text-xs leading-relaxed text-muted">{product.brand || "Без бренда"} · {formatNumber(product.calories100g)} ккал / 100 г · Б {formatNumber(product.protein100g)} · Ж {formatNumber(product.fat100g)} · У {formatNumber(product.carbs100g)}</p></div>
          <div className="nutrition-actions grid min-w-0 shrink-0 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-2 sm:flex sm:flex-wrap">
            <button type="button" disabled={savingEntry || loadingDay || !!dayError} onClick={() => { closeEntry(); setSelected(product); setGrams("100"); window.location.hash = "entry-editor"; }} className="col-span-2 min-h-11 rounded-lg bg-forest px-3 py-2 text-sm font-bold text-white sm:col-span-1">Выбрать</button>
            <button type="button" disabled={savingProduct} onClick={() => {
              setCustom({ name: product.name, brand: product.brand || "", calories: String(product.calories100g), protein: String(product.protein100g), fat: String(product.fat100g), carbs: String(product.carbs100g) });
              setError("");
              setEditingProductId(product.id);
              setShowCustom(true);
              window.location.hash = "product-editor";
            }} className="min-h-11 rounded-lg border border-forest px-3 py-2 text-sm font-bold text-forest">Редактировать</button>
            <button type="button" disabled={savingProduct || savingEntry} onClick={() => setConfirmation({ message: "Удалить продукт из каталога? Записи в дневнике сохранятся.", run: () => void deleteProduct(product) })} className="min-h-11 rounded-lg px-3 py-2 text-sm font-bold text-red-400">Удалить</button>
          </div>
        </li>)}</ul>
      </section>
    </div>
  </main>;
}
