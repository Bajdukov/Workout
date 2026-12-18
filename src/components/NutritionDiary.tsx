"use client";

import { useEffect, useState } from "react";
import { dayKey, parseDay, shiftDay } from "@/lib/dates";
import { MEALS, NUTRIENTS as GOAL_FIELDS, nutritionTotals, type Totals } from "@/lib/nutrition";
import ConfirmDialog from "./ConfirmDialog";
import DiaryHeader from "./DiaryHeader";
import NutritionSummary from "./NutritionSummary";

type Product = {
  id: string;
  name: string;
  brand: string;
  calories100g: number;
  protein100g: number;
  fat100g: number;
  carbs100g: number;
  source: string;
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
};

const emptyCustom = { name: "", brand: "", calories: "", protein: "", fat: "", carbs: "" };
const emptyGoal = { protein: "", fat: "", carbs: "" };
const MACRO_FIELDS = GOAL_FIELDS.filter(field => field.key !== "calories");

export default function NutritionDiary() {
  const [date, setDate] = useState(() => dayKey());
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
  const [revision, setRevision] = useState(0);
  const [confirmation, setConfirmation] = useState<{ message: string; run: () => void } | null>(null);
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
    if (!custom.name.trim()) { setError("Введи название продукта."); return; }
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
      setQuery("");
      setNotice("Продукт сохранён.");
    } catch {
      setError("Не удалось сохранить продукт. Попробуй ещё раз.");
    } finally {
      setSavingProduct(false);
    }
  }

  async function deleteEntry(id: string) {
    try {
      const response = await fetch(`/api/nutrition/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setEntries(current => current.filter(entry => entry.id !== id));
      if (editingEntryId === id) closeEntry();
      setRevision(current => current + 1);
    } catch { setNotice("Не удалось удалить запись питания."); }
  }

  async function deleteProduct(id: string) {
    try {
      const response = await fetch(`/api/foods/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setProducts(current => current.filter(product => product.id !== id));
      setSelected(current => current?.id === id ? null : current);
      if (editingProductId === id) { setEditingProductId(null); setShowCustom(false); }
    } catch { setError("Не удалось удалить продукт."); }
  }

  const totals = nutritionTotals(entries);
  const amount = Number(grams);
  const preview = selected && Number.isFinite(amount) && amount > 0 ? nutritionTotals([{ ...selected, grams: amount }]) : null;
  const queryKey = query.trim().toLocaleLowerCase("ru-RU");
  const results = products.filter(product => `${product.name} ${product.brand ?? ""}`.toLocaleLowerCase("ru-RU").includes(queryKey));
  const mealGroups = [...new Set([...MEALS, ...entries.map(entry => entry.meal)])]
    .map(mealName => ({ mealName, items: entries.filter(entry => entry.meal === mealName) }))
    .filter(group => group.items.length > 0);

  return <main className="min-h-screen pb-12">
    <DiaryHeader title="Дневник питания" page="/nutrition" />
    <div className="mx-auto max-w-6xl px-5">
      {confirmation && <ConfirmDialog message={confirmation.message} onCancel={() => setConfirmation(null)} onConfirm={() => { setConfirmation(null); confirmation.run(); }} />}
      {notice && <div className="mt-4 flex justify-between rounded-xl bg-mint px-4 py-2 text-sm text-forest"><p role="status">{notice}</p><button type="button" aria-label="Скрыть уведомление" onClick={() => setNotice("")}>×</button></div>}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Предыдущий день" disabled={savingEntry} onClick={() => chooseDay(shiftDay(date, -1))} className="rounded-xl border border-slate-200 px-3 py-2">←</button>
        <input aria-label="Дата дневника" disabled={savingEntry} value={date} onChange={event => chooseDay(event.target.value)} type="date" className="min-w-0 rounded-xl border border-slate-200 px-3 py-2" />
        <button type="button" aria-label="Следующий день" disabled={savingEntry} onClick={() => chooseDay(shiftDay(date, 1))} className="rounded-xl border border-slate-200 px-3 py-2">→</button>
        <button type="button" disabled={savingEntry} onClick={() => chooseDay(dayKey())} className="rounded-xl border border-forest px-3 py-2 text-sm text-forest">Сегодня</button>
      </div>
      <section className="mt-6" aria-labelledby="daily-nutrition">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="daily-nutrition" className="text-lg font-black">Итоги за день</h2>
          <button type="button" aria-expanded={showGoalForm} onClick={() => {
            setGoalForm(goal ? { protein: String(goal.protein), fat: String(goal.fat), carbs: String(goal.carbs) } : emptyGoal);
            setGoalError("");
            setShowGoalForm(open => !open);
          }} className="rounded-xl border border-forest px-3 py-2 text-sm font-bold text-forest">{goal ? "Изменить цели" : "Задать цели"}</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {GOAL_FIELDS.map(({ key, label, unit }) => {
            const target = goal?.[key] ?? 0;
            const total = totals[key];
            const format = (value: number) => value.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
            return <div key={key} className="rounded-2xl bg-white p-4">
              <p className="text-sm text-muted">{label}</p>
              <p className="mt-1 text-lg font-black">{format(total)} {unit}</p>
              {target > 0 && <>
                <p className="text-xs text-muted">Цель: {format(target)} {unit}</p>
                <progress aria-label={label} max={target} value={Math.min(total, target)} className="mt-2 w-full accent-[#d68cff]" />
                <p className="text-xs text-muted">{total > target ? "Сверх цели" : "Осталось"}: {format(Math.abs(target - total))} {unit}</p>
              </>}
            </div>;
          })}
        </div>
        {showGoalForm && <form noValidate onSubmit={event => { event.preventDefault(); void saveGoals(); }} className="mt-4 rounded-2xl bg-white p-4">
           <p className="text-sm text-muted">Цели одинаковы для всех дней. Калории рассчитываются по БЖУ. Введи 0, чтобы отключить отдельную цель по БЖУ.</p>
          <fieldset disabled={savingGoal} className="mt-3 grid gap-3 sm:grid-cols-2">
             {MACRO_FIELDS.map(({ key, label, unit }) => <label key={key} className="grid gap-1 text-sm">
              {label}, {unit}
              <input type="number" min="0" step="any" value={goalForm[key]} onChange={event => { const value = event.currentTarget.value; setGoalForm(current => ({ ...current, [key]: value })); }} className="min-w-0 rounded-xl border border-slate-200 px-3 py-2" />
             </label>)}
           </fieldset>
           <p className="mt-4 text-sm">
             Цель по калориям:{" "}
             <output aria-label="Цель по калориям" className="font-bold text-forest">
               {showGoalCalories ? `${goalCalories.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} ккал` : "—"}
             </output>
           </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button disabled={savingGoal} className="rounded-xl bg-forest px-4 py-2 font-bold text-white">{savingGoal ? "Сохраняем…" : "Сохранить цели"}</button>
            <button type="button" disabled={savingGoal} onClick={() => { setShowGoalForm(false); setGoalError(""); }} className="px-3 py-2 text-sm text-muted">Отмена</button>
          </div>
        </form>}
        {goalError && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{goalError}</p>}
      </section>
      <NutritionSummary date={date} revision={revision} />
      <section className="mt-6 rounded-2xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-black">Локальная база продуктов</h2>
        <input type="search" aria-label="Поиск по названию или бренду" value={query} onChange={event => setQuery(event.target.value)} className="mt-4 w-full rounded-xl border border-slate-200 px-4 py-3" placeholder="Название или бренд" />
        {loading && <p role="status" className="mt-3 text-sm text-muted">Загружаем продукты…</p>}
        {error && !products.length && !loading && <button type="button" onClick={loadFoods} className="mt-3 text-sm text-forest">Обновить список продуктов</button>}
        {error && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{error}</p>}
        {!loading && !error && results.length === 0 && <p className="mt-4 text-sm text-muted">Продукты не найдены. Можно добавить свой продукт вручную.</p>}
        <div id="product-editor" className="mt-4">
          {!showCustom && <button onClick={() => { setCustom(emptyCustom); setEditingProductId(null); setShowCustom(true); }} className="text-sm font-bold text-forest">+ Ввести свой продукт</button>}
          {showCustom && <form noValidate onSubmit={event => { event.preventDefault(); void addCustomProduct(); }} className="rounded-xl border border-slate-200 p-4">
            <h3 className="font-bold">{editingProductId ? "Редактирование продукта" : "Новый продукт"}</h3>
            <p className="mt-1 text-sm text-muted">Питательность указывается на 100 г.</p>
            <fieldset disabled={savingProduct} className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">Название<input value={custom.name} onChange={event => setCustom({ ...custom, name: event.target.value })} className="min-w-0 rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="grid gap-1 text-sm">Бренд (необязательно)<input value={custom.brand} onChange={event => setCustom({ ...custom, brand: event.target.value })} className="min-w-0 rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              {GOAL_FIELDS.map(({ key, label, unit }) => {
                return <label key={key} className="grid gap-1 text-sm">{label}, {unit}<input value={custom[key]} onChange={event => { const value = event.currentTarget.value; setCustom(current => ({ ...current, [key]: value })); }} type="number" min="0" step="any" className="min-w-0 rounded-xl border border-slate-200 px-3 py-2.5" /></label>;
              })}
            </fieldset>
            <div className="mt-4 flex flex-wrap gap-2">
              <button disabled={savingProduct || loading} className="rounded-xl bg-forest px-4 py-2 font-bold text-white">{savingProduct ? "Сохраняем…" : editingProductId ? "Сохранить изменения" : "Сохранить продукт"}</button>
              <button type="button" disabled={savingProduct} onClick={() => { setEditingProductId(null); setShowCustom(false); setError(""); }} className="rounded-lg px-3 py-2 text-sm text-muted">Отмена</button>
            </div>
          </form>}
        </div>
        <div className="mt-5 space-y-2">{results.map(product => <div key={product.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="break-words font-bold">{product.name}</p><p className="text-xs text-muted">{product.brand || "Без бренда"} · {Math.round(product.calories100g)} ккал / 100 г · Б {product.protein100g} · Ж {product.fat100g} · У {product.carbs100g}</p></div>
          <div className="flex flex-wrap gap-2">
            <button disabled={savingEntry} onClick={() => { closeEntry(); setSelected(product); setGrams("100"); window.location.hash = "entry-editor"; }} className="rounded-lg bg-forest px-3 py-2 text-sm font-bold text-white">Выбрать</button>
            <button disabled={savingProduct} onClick={() => {
              setCustom({ name: product.name, brand: product.brand || "", calories: String(product.calories100g), protein: String(product.protein100g), fat: String(product.fat100g), carbs: String(product.carbs100g) });
              setError("");
              setEditingProductId(product.id);
              setShowCustom(true);
              window.location.hash = "product-editor";
            }} className="rounded-lg border border-forest px-2 py-1 text-sm font-bold text-forest">Редактировать</button>
            <button disabled={savingProduct || savingEntry} onClick={() => setConfirmation({ message: "Удалить продукт из каталога? Записи в дневнике сохранятся.", run: () => void deleteProduct(product.id) })} className="rounded-lg px-2 py-1 text-sm font-bold text-red-400">Удалить</button>
          </div>
        </div>)}</div>
      </section>
      <div id="entry-editor" />
      {selected && <section className="mt-5 rounded-2xl bg-white p-5 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-wider text-forest">{editingEntryId ? "Редактирование записи" : "Выбранный продукт"}</p><h2 className="mt-1 text-lg font-black">{selected.name}</h2></div>
          <button disabled={savingEntry} onClick={closeEntry} className="text-sm text-muted">Закрыть ×</button>
        </div>
        <fieldset disabled={savingEntry} className="mt-4 grid gap-3 sm:grid-cols-3">
          {editingEntryId && <input aria-label="Дата записи" value={entryDate} onChange={event => setEntryDate(event.target.value)} type="date" className="rounded-xl border border-slate-200 px-4 py-3" />}
          <select aria-label="Приём пищи" value={meal} onChange={event => setMeal(event.target.value)} className="rounded-xl border border-slate-200 px-4 py-3">{MEALS.map(item => <option key={item}>{item}</option>)}</select>
          <input aria-label="Граммы" value={grams} onChange={event => setGrams(event.target.value)} type="number" min="0" step="any" className="rounded-xl border border-slate-200 px-4 py-3" placeholder="Граммы" />
        </fieldset>
        {preview && <p className="mt-3 text-sm text-muted">На эту порцию: {GOAL_FIELDS.map(({ key, unit, label }) => `${label.toLowerCase()} ${preview[key].toLocaleString("ru-RU", { maximumFractionDigits: 1 })} ${unit}`).join(" · ")}</p>}
        {entryError && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{entryError}</p>}
        <button disabled={savingEntry || loadingDay || !!dayError} onClick={addEntry} className="mt-3 rounded-xl bg-forest px-4 py-3 font-bold text-white">{savingEntry ? "Сохраняем…" : editingEntryId ? "Сохранить изменения" : "Добавить в дневник"}</button>
      </section>}
      <section className="mt-8">
        <h2 className="text-2xl font-black">Записи за день</h2>
        <div className="mt-4 space-y-3">
          {loadingDay && <p role="status" className="text-muted">Загружаем записи…</p>}
          {dayError && <div className="alert-error rounded-xl p-3"><p role="alert">{dayError}</p><button type="button" className="mt-2 text-sm font-bold text-forest" onClick={() => setDayReload(current => current + 1)}>Повторить загрузку</button></div>}
          {!loadingDay && !dayError && entries.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-muted">{date ? "Пока ничего не записано." : "Выбери дату дневника."}</p>}
          {mealGroups.map(({ mealName, items }) => <section key={mealName} className="space-y-2">
            <h3 className="font-bold text-forest">{mealName} · {Math.round(nutritionTotals(items).calories)} ккал</h3>
            {items.map(entry => <article key={entry.id} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <div><h4 className="font-black">{entry.productName}</h4><p className="mt-1 text-sm text-muted">{entry.grams} г · {Math.round(entry.calories100g * entry.grams / 100)} ккал · Б {Math.round(entry.protein100g * entry.grams / 100)} г · Ж {Math.round(entry.fat100g * entry.grams / 100)} г · У {Math.round(entry.carbs100g * entry.grams / 100)} г</p></div>
            <div className="flex flex-wrap gap-2">
              <button disabled={savingEntry} onClick={() => {
                setMeal(entry.meal);
                setGrams(String(entry.grams));
                setEntryDate(date);
                setEntryError("");
                setSelected({ id: entry.id, name: entry.productName, brand: "", calories100g: entry.calories100g, protein100g: entry.protein100g, fat100g: entry.fat100g, carbs100g: entry.carbs100g, source: "" });
                setEditingEntryId(entry.id);
                window.location.hash = "entry-editor";
              }} className="rounded-lg border border-forest px-2 py-1 text-sm font-bold text-forest">Редактировать</button>
              <button disabled={savingEntry} onClick={() => setConfirmation({ message: "Удалить запись из дневника?", run: () => void deleteEntry(entry.id) })} className="rounded-lg px-2 py-1 text-sm font-bold text-red-400 hover:bg-red-500/10">Удалить</button>
            </div>
          </article>)}
          </section>)}
        </div>
      </section>
    </div>
  </main>;
}
