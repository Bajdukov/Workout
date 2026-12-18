"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ProgressChart from "./ProgressChart";
import DiaryHeader from "./DiaryHeader";
import ConfirmDialog from "./ConfirmDialog";
import EditorDialog from "./EditorDialog";
import WorkoutCalendar from "./WorkoutCalendar";
import { dayKey, parseDay } from "@/lib/dates";
import { isWorkoutPhase, WORKOUT_PHASE_KEYS, WORKOUT_PHASES } from "@/lib/workoutPhases";
import type { WorkoutPhase } from "@prisma/client";

type Workout = {
  id: string;
  date: string;
  createdAt: string;
  day: string;
  title: string;
  notes: string | null;
  phase: WorkoutPhase | null;
  exercises: {
    id: string;
    name: string;
    sets: { id: string; weight: number; reps: number; setNumber: number }[];
  }[];
};

type CatalogExercise = { id: string; name: string; muscle: string };
type WorkoutTemplate = { id: string; title: string; exercises: { name: string; sets: { weight: number; reps: number }[] }[] };
type SetDraft = { weight: string; reps: string };
type ExerciseDraft = { id: number; name: string; muscle: string; sets: SetDraft[] };
type WorkoutDraft = { title: string; date: string; notes: string; exerciseDrafts: ExerciseDraft[]; phase?: WorkoutPhase | null };

const emptySet = (): SetDraft => ({ weight: "", reps: "" });
const DRAFT_KEY = "workout-diary:draft";
const CATEGORIES = ["Грудь", "Спина", "Ноги", "Плечи", "Руки", "Пресс", "Кор", "Другое"];
const emptyExercise = (id: number): ExerciseDraft => ({ id, name: "", muscle: CATEGORIES[0], sets: [emptySet()] });

export default function Dashboard({
  initialWorkouts,
  initialCatalog,
  initialTemplates,
}: {
  initialWorkouts: Workout[];
  initialCatalog: CatalogExercise[];
  initialTemplates: WorkoutTemplate[];
}) {
  const [workouts, setWorkouts] = useState(initialWorkouts);
  const [catalog, setCatalog] = useState<CatalogExercise[]>(initialCatalog);
  const [templates, setTemplates] = useState(initialTemplates);
  const [templateError, setTemplateError] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showWorkoutDetails, setShowWorkoutDetails] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showCatalogForm, setShowCatalogForm] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("");
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [newExercise, setNewExercise] = useState("");
  const [newMuscle, setNewMuscle] = useState("Другое");
  const [exerciseError, setExerciseError] = useState("");
  const [exerciseNotice, setExerciseNotice] = useState("");
  const [editingWorkoutId, setEditingWorkoutId] = useState<string | null>(null);
  const [title, setTitle] = useState("Тренировка");
  const [date, setDate] = useState(() => dayKey());
  const [notes, setNotes] = useState("");
  const [phase, setPhase] = useState<WorkoutPhase | null>(null);
  const [calendarDay, setCalendarDay] = useState("");
  const [exerciseDrafts, setExerciseDrafts] = useState<ExerciseDraft[]>([emptyExercise(1)]);
  const [workoutError, setWorkoutError] = useState("");
  const [saving, setSaving] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [addingExercise, setAddingExercise] = useState(false);
  const [deletingExerciseId, setDeletingExerciseId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [confirmation, setConfirmation] = useState<{ message: string; run: () => void } | null>(null);
  const initialDraft = useRef("");
  const list = calendarDay ? workouts.filter(workout => workout.day === calendarDay) : workouts;
  const draft = JSON.stringify({ title, date, notes, exerciseDrafts, phase });
  const dirty = showForm && initialDraft.current !== draft;
  const router = useRouter();
  const currentTotalVolume = workouts.reduce((total, workout) => total + workout.exercises.reduce((exerciseTotal, exercise) => exerciseTotal + exercise.sets.reduce((setTotal, set) => setTotal + set.weight * set.reps, 0), 0), 0);
  const search = catalogQuery.trim().toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
  const catalogGroups = CATEGORIES
    .filter(category => !catalogCategory || category === catalogCategory)
    .map(category => ({
      category,
      exercises: catalog.filter(item => item.muscle === category && item.name.toLocaleLowerCase("ru-RU").replaceAll("ё", "е").includes(search)),
    }))
    .filter(group => group.exercises.length > 0);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      if (saved) {
        const { fields, baseline, workoutId } = JSON.parse(saved) as { fields: WorkoutDraft; baseline: string; workoutId: string | null };
        const baselineFields: WorkoutDraft = JSON.parse(baseline);
        initialDraft.current = JSON.stringify({ ...baselineFields, phase: baselineFields.phase ?? null });
        setEditingWorkoutId(workoutId);
        setTitle(fields.title);
        setDate(fields.date);
        setNotes(fields.notes);
        setExerciseDrafts(fields.exerciseDrafts);
        setPhase(fields.phase ?? null);
        setShowForm(true);
        setNotice("Несохранённый черновик восстановлен.");
      }
    } catch { /* Хранилище браузера может быть недоступно. */ }
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    try {
      if (dirty) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ fields: JSON.parse(draft), baseline: initialDraft.current, workoutId: editingWorkoutId }));
      else sessionStorage.removeItem(DRAFT_KEY);
    } catch { /* Предупреждение о закрытии остаётся доступным. */ }
  }, [draftReady, dirty, draft, editingWorkoutId]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function discardOr(run: () => void) {
    if (dirty) setConfirmation({ message: "В тренировке есть несохранённые изменения. Закрыть черновик?", run });
    else run();
  }

  function openForm(workout?: Workout | WorkoutTemplate, copy = false) {
    if (saving) return;
    discardOr(() => { void prepareForm(workout, copy); });
  }

  async function prepareForm(workout?: Workout | WorkoutTemplate, copy = false) {
    setShowForm(true);
    setShowWorkoutDetails(false);
    setWorkoutError("");
    const existing = workout && !copy && "day" in workout ? workout : null;
    const targetDay = existing?.day ?? (calendarDay || dayKey());
    const previousWorkout = workouts.find(item => item.day <= targetDay);
    const next = {
      title: workout?.title ?? "Тренировка",
      date: targetDay,
      notes: workout && "notes" in workout ? workout.notes ?? "" : "",
      exerciseDrafts: workout?.exercises.length ? workout.exercises.map((ex, index) => ({
        id: index + 1,
        name: ex.name,
        muscle: catalog.find(item => item.name === ex.name)?.muscle ?? "Другое",
        sets: ex.sets.length ? ex.sets.map(set => ({ weight: String(set.weight), reps: String(set.reps) })) : [emptySet()],
      })) : [emptyExercise(1)],
      phase: existing ? existing.phase : previousWorkout?.phase ?? null,
    };
    initialDraft.current = JSON.stringify(next);
    setEditingWorkoutId(existing?.id ?? null);
    setTitle(next.title);
    setDate(next.date);
    setNotes(next.notes);
    setExerciseDrafts(next.exerciseDrafts);
    setPhase(next.phase);
    await loadCatalog(setWorkoutError);
  }

  async function loadCatalog(onError: (message: string) => void) {
    if (catalog.length || loadingCatalog) return;
    setLoadingCatalog(true);
    try {
      const response = await fetch("/api/exercises");
      if (!response.ok) throw new Error();
      const data = await response.json();
      setCatalog(current => current.length ? current : data.exercises);
    } catch {
      onError("Не удалось загрузить каталог упражнений.");
    } finally {
      setLoadingCatalog(false);
    }
  }

  function openCatalog() {
    setShowCatalogForm(false);
    setCatalogQuery("");
    setCatalogCategory("");
    setExerciseError("");
    setExerciseNotice("");
    setShowCatalog(true);
    void loadCatalog(setExerciseError);
  }

  async function saveTemplate(workoutId: string) {
    setTemplateError("");
    setSavingTemplate(true);
    try {
      const response = await fetch("/api/workout-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workoutId }),
      });
      if (!response.ok) throw new Error();
      const { template } = await response.json();
      setTemplates(current => [template, ...current]);
      setNotice("Шаблон сохранён.");
    } catch {
      setTemplateError("Не удалось сохранить шаблон.");
    } finally {
      setSavingTemplate(false);
    }
  }

  async function deleteTemplate(id: string) {
    setTemplateError("");
    try {
      const response = await fetch(`/api/workout-templates/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setTemplates(current => current.filter(template => template.id !== id));
    } catch {
      setTemplateError("Не удалось удалить шаблон.");
    }
  }

  function updateExercise(id: number, name: string) {
    setExerciseDrafts(current => current.map(item => item.id === id ? { ...item, name } : item));
  }

  function updateExerciseCategory(id: number, muscle: string) {
    setExerciseDrafts(current => current.map(item => item.id === id ? { ...item, muscle, name: "" } : item));
  }

  function updateSet(exerciseId: number, setIndex: number, field: keyof SetDraft, value: string) {
    setExerciseDrafts(current => current.map(exercise => exercise.id === exerciseId
      ? { ...exercise, sets: exercise.sets.map((set, index) => index === setIndex ? { ...set, [field]: value } : set) }
      : exercise));
  }

  function addExerciseDraft() {
    setExerciseDrafts(current => current.length < 20 ? [...current, emptyExercise(Math.max(...current.map(item => item.id)) + 1)] : current);
  }

  function removeExerciseDraft(id: number) {
    setExerciseDrafts(current => current.length > 1 ? current.filter(item => item.id !== id) : current);
  }

  function addSet(exerciseId: number) {
    setExerciseDrafts(current => current.map(exercise => exercise.id === exerciseId && exercise.sets.length < 30
      ? { ...exercise, sets: [...exercise.sets, { ...exercise.sets[exercise.sets.length - 1] }] }
      : exercise));
  }

  function removeSet(exerciseId: number, setIndex: number) {
    setExerciseDrafts(current => current.map(exercise => exercise.id === exerciseId && exercise.sets.length > 1
      ? { ...exercise, sets: exercise.sets.filter((_, index) => index !== setIndex) }
      : exercise));
  }

  async function addCatalogExercise() {
    if (addingExercise || deletingExerciseId || loadingCatalog) return;
    setExerciseError("");
    setExerciseNotice("");
    if (newExercise.trim().length < 2) {
      setExerciseError("Введи название упражнения (минимум 2 символа).");
      return;
    }
    setAddingExercise(true);
    try {
      const response = await fetch("/api/exercises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newExercise, muscle: newMuscle }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error();
      const exercise: CatalogExercise = data.exercise;
      setCatalog(current => [...current.filter(item => item.id !== exercise.id), exercise].sort((a, b) => a.name.localeCompare(b.name, "ru")));
      setExerciseDrafts(current => current.map(item => item.name === exercise.name ? { ...item, muscle: exercise.muscle } : item));
      setNewExercise("");
      setExerciseNotice(`Упражнение «${exercise.name}» сохранено.`);
    } catch {
      setExerciseError("Не удалось добавить упражнение.");
    } finally {
      setAddingExercise(false);
    }
  }

  async function deleteCatalogExercise(exercise: CatalogExercise) {
    if (addingExercise || deletingExerciseId) return;
    setExerciseError("");
    setExerciseNotice("");
    setDeletingExerciseId(exercise.id);
    try {
      const response = await fetch(`/api/exercises/${encodeURIComponent(exercise.id)}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setExerciseError(data?.error || "Не удалось удалить упражнение. Попробуй ещё раз.");
        return;
      }
      setCatalog(current => current.filter(item => item.id !== exercise.id));
      setExerciseNotice(`Упражнение «${exercise.name}» удалено из каталога. Сохранённые тренировки не изменены.`);
    } catch {
      setExerciseError("Не удалось удалить упражнение. Проверь соединение и попробуй ещё раз.");
    } finally {
      setDeletingExerciseId(null);
    }
  }

  async function saveWorkout() {
    if (saving) return;
    setWorkoutError("");
    if (!title.trim()) {
      setShowWorkoutDetails(true);
      setWorkoutError("Введи название тренировки.");
      return;
    }
    if (!parseDay(date)) {
      setShowWorkoutDetails(true);
      setWorkoutError("Выбери дату тренировки.");
      return;
    }
    if (exerciseDrafts.some(exercise => !exercise.name.trim())) {
      setWorkoutError("Выбери или введи название для каждого упражнения.");
      return;
    }
    if (exerciseDrafts.some(exercise => exercise.sets.some(set => set.weight === "" || set.reps === ""))) {
      setWorkoutError("Заполни вес и повторения для каждого подхода.");
      return;
    }
    if (exerciseDrafts.some(exercise => exercise.sets.some(set => !Number.isFinite(Number(set.weight)) || Number(set.weight) < 0 || !Number.isSafeInteger(Number(set.reps)) || Number(set.reps) < 1))) {
      setWorkoutError("Вес должен быть неотрицательным, а повторения — целым числом от 1.");
      return;
    }

    setSaving(true);
    const payload = {
      title,
      date,
      notes,
      phase,
      exercises: exerciseDrafts.map(exercise => ({
        name: exercise.name,
        sets: exercise.sets.map(set => ({ weight: Number(set.weight), reps: Number(set.reps) })),
      })),
    };

    try {
      const response = await fetch(editingWorkoutId ? `/api/workouts/${editingWorkoutId}` : "/api/workouts", {
        method: editingWorkoutId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (response.ok) {
        const saved: Workout = data.workout;
        setWorkouts(current => [saved, ...current.filter(workout => workout.id !== saved.id)]
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
        setEditingWorkoutId(null);
        setShowForm(false);
        if (calendarDay) setCalendarDay(saved.day);
        setNotice("Тренировка сохранена.");
        setExerciseDrafts([emptyExercise(Date.now())]);
        router.refresh();
      } else {
        setWorkoutError(data.error || "Не удалось сохранить тренировку.");
      }
    } catch {
      setWorkoutError("Не удалось сохранить тренировку. Попробуй ещё раз.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteWorkout(id: string) {
    setActionError("");
    try {
      const response = await fetch(`/api/workouts/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setWorkouts(current => current.filter(workout => workout.id !== id));
      if (editingWorkoutId === id) {
        setEditingWorkoutId(null);
        setShowForm(false);
      }
      router.refresh();
    } catch { setActionError("Не удалось удалить тренировку. Попробуй ещё раз."); }
  }

  const editorDay = date === dayKey() ? "Сегодня" : parseDay(date)?.toLocaleDateString("ru-RU") ?? "Укажи дату";

  return <main className="app-main min-h-screen">
    <DiaryHeader title="Дневник тренировок" page="/dashboard" onNavigate={() => {
      if (saving) return false;
      if (!dirty) return true;
      discardOr(() => {
        try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* Хранилище недоступно. */ }
        setShowForm(false);
        router.push("/nutrition");
      });
      return false;
    }}>
      <button type="button" onClick={openCatalog} aria-haspopup="dialog" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-transparent px-3 py-2 text-sm font-bold text-forest">Упражнения</button>
      <button type="button" disabled={saving} onClick={() => openForm()} aria-haspopup="dialog" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-transparent bg-forest px-3 py-2 text-sm font-bold text-white">+ Тренировка</button>
    </DiaryHeader>

    <div className="page-container mx-auto max-w-6xl">
      {notice && !showCatalog && !showForm && <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-mint px-4 py-2 text-sm text-forest"><p role="status">{notice}</p><button type="button" aria-label="Скрыть уведомление" onClick={() => setNotice("")} className="min-h-11 min-w-11 shrink-0 rounded-lg">×</button></div>}
      {actionError && <p role="alert" className="alert-error mt-4 rounded-xl px-4 py-3 text-sm">{actionError}</p>}
      <section aria-label="Сводка тренировок" className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:grid-cols-3 sm:gap-4">
        <div className="stat-accent rounded-2xl p-4 text-white shadow-card sm:p-5"><p className="text-sm opacity-80">Тренировок</p><p className="mt-2 text-3xl font-black sm:text-4xl">{workouts.length}</p><p className="mt-1 text-sm opacity-80">за всё время</p></div>
        <div className="min-w-0 rounded-2xl bg-white p-4 shadow-card sm:p-5"><p className="text-sm text-muted">Общий объём</p><p className="mt-2 break-words text-3xl font-black sm:text-4xl">{Math.round(currentTotalVolume).toLocaleString("ru-RU")}</p><p className="mt-1 text-sm text-muted">кг × повторения</p></div>
        <div className="stat-soft col-span-2 rounded-2xl p-4 shadow-card sm:col-span-1 sm:p-5"><p className="text-sm text-forest">Последняя тренировка</p><p className="mt-2 text-2xl font-black">{workouts[0] ? parseDay(workouts[0].day)?.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) : "Пока нет"}</p></div>
      </section>

      <div className="mt-6 grid items-start gap-6 sm:mt-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <section className="min-w-0 rounded-2xl bg-white p-4 shadow-card sm:p-5"><h2 className="text-xl font-black">Прогресс</h2><ProgressChart workouts={workouts} /></section>
        <WorkoutCalendar workouts={workouts} selected={calendarDay} onSelect={setCalendarDay} />
      </div>

      {showCatalog && <EditorDialog title="Мои упражнения" busy={addingExercise || deletingExerciseId !== null} onClose={() => setShowCatalog(false)}>
        <div className="grid gap-2 sm:grid-cols-2">
          <input type="search" value={catalogQuery} onChange={event => setCatalogQuery(event.target.value)} aria-label="Поиск по упражнениям" placeholder="Поиск по упражнениям" className="min-h-11 min-w-0 w-full rounded-xl border border-slate-200 px-3 py-2.5" />
          <select value={catalogCategory} onChange={event => setCatalogCategory(event.target.value)} aria-label="Фильтр по категории" className="min-h-11 min-w-0 w-full rounded-xl border border-slate-200 px-3 py-2.5">
            <option value="">Все категории</option>
            {CATEGORIES.map(category => <option key={category}>{category}</option>)}
          </select>
        </div>
        <button type="button" disabled={addingExercise || deletingExerciseId !== null} aria-expanded={showCatalogForm} aria-controls="catalog-new-exercise"
          onClick={() => setShowCatalogForm(open => !open)} className="mt-2 min-h-11 rounded-xl px-2 text-sm font-bold text-forest">
          {showCatalogForm ? "− Скрыть форму" : "+ Новое упражнение"}
        </button>
        <form id="catalog-new-exercise" hidden={!showCatalogForm} onSubmit={event => { event.preventDefault(); void addCatalogExercise(); }} className="mt-2 rounded-xl border border-slate-200 p-3">
          <fieldset disabled={addingExercise || deletingExerciseId !== null || loadingCatalog} className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <input value={newExercise} onChange={event => setNewExercise(event.target.value)} aria-label="Название упражнения" maxLength={100} className="min-h-11 w-full min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2" placeholder="Название упражнения" />
            <select value={newMuscle} onChange={event => setNewMuscle(event.target.value)} aria-label="Категория нового упражнения" className="min-h-11 min-w-0 rounded-xl border border-slate-200 px-3 py-2">
              {CATEGORIES.map(category => <option key={category}>{category}</option>)}
            </select>
            <button className="min-h-11 rounded-xl bg-forest px-4 py-2 font-bold text-white">{addingExercise ? "Добавляем…" : "Добавить"}</button>
          </fieldset>
        </form>
        {exerciseError && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{exerciseError}</p>}
        {exerciseNotice && <p role="status" className="mt-3 break-words rounded-xl bg-mint px-4 py-3 text-sm text-forest">{exerciseNotice}</p>}
        {loadingCatalog && <p role="status" className="mt-4 text-sm text-muted">Загружаем упражнения…</p>}
        {!loadingCatalog && catalogGroups.length === 0 && <p className="mt-4 text-sm text-muted">Упражнения не найдены.</p>}
        <div className="mt-4 grid items-start gap-3 sm:grid-cols-2">
          {catalogGroups.map(group => <section key={group.category} className="min-w-0 rounded-xl border border-slate-200 p-3">
            <div className="catalog-heading flex items-center justify-between rounded-lg px-3 py-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-forest">{group.category}</h3>
              <span className="rounded-full bg-slate-50 px-2 py-0.5 text-xs font-bold text-muted">{group.exercises.length}</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              {group.exercises.map(item => <li key={item.id} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span>
                <button type="button" disabled={addingExercise || deletingExerciseId !== null} aria-label={`Удалить упражнение ${item.name}`} onClick={() => setConfirmation({ message: `Удалить упражнение «${item.name}» из базы? Сохранённые тренировки и подходы не изменятся.`, run: () => void deleteCatalogExercise(item) })} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-2 py-2 text-sm font-bold text-red-400 hover:bg-red-500/10">
                  {deletingExerciseId === item.id ? "Удаляем…" : "Удалить"}
                </button>
              </li>)}
            </ul>
          </section>)}
        </div>
      </EditorDialog>}

      <div className="mt-8"><h2 className="text-2xl font-black">Твои тренировки</h2><p className="mt-1 text-sm text-muted">История и заметки о прогрессе</p></div>

      {templates.length > 0 && <details className="mt-4 rounded-2xl bg-white p-4 shadow-card">
        <summary className="flex min-h-11 items-center font-bold text-forest">Шаблоны тренировок ({templates.length})</summary>
        <ul className="mt-3 space-y-3">
          {templates.map(template => <li key={template.id} className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
            <span className="min-w-0 break-words font-bold">{template.title}</span>
            <div className="grid grid-cols-[1.5fr_1fr] gap-2 sm:flex">
              <button type="button" disabled={saving} onClick={() => openForm(template, true)} className="min-h-11 rounded-lg border border-forest px-3 py-2 text-sm font-bold text-forest">Использовать</button>
              <button type="button" onClick={() => setConfirmation({ message: "Удалить шаблон? Тренировки сохранятся.", run: () => void deleteTemplate(template.id) })} className="min-h-11 rounded-lg px-3 py-2 text-sm font-bold text-red-400">Удалить</button>
            </div>
          </li>)}
        </ul>
      </details>}
      {templateError && <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm">{templateError}</p>}
      {showForm && <EditorDialog
        title={editingWorkoutId ? "Редактировать тренировку" : "Новая тренировка"}
        busy={saving}
        onClose={() => discardOr(() => setShowForm(false))}
        footer={<>
          {notice === "Несохранённый черновик восстановлен." && <p role="status" className="mb-2 text-sm text-forest">{notice}</p>}
          {workoutError && <p role="alert" className="alert-error mb-3 rounded-xl px-4 py-3 text-sm font-bold">{workoutError}</p>}
          <button type="button" disabled={saving || loadingCatalog} onClick={saveWorkout} className="min-h-11 w-full rounded-xl bg-forest px-4 py-3 font-bold text-white sm:ml-auto sm:block sm:w-auto">{saving ? "Сохраняем…" : editingWorkoutId ? "Сохранить изменения" : "Сохранить тренировку"}</button>
        </>}
      >
        <fieldset disabled={saving} className="w-full min-w-0">
          <button type="button" aria-expanded={showWorkoutDetails} aria-controls="workout-details"
            onClick={() => setShowWorkoutDetails(open => !open)}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left sm:hidden">
            <span className="min-w-0">
              <span className="block text-xs text-muted">Детали тренировки</span>
              <span className="block text-sm font-bold">{editorDay} · {phase ? `${WORKOUT_PHASES[phase].label} неделя` : "Без фазы"}</span>
            </span>
            <span aria-hidden="true" className="text-forest">{showWorkoutDetails ? "−" : "+"}</span>
          </button>
          <div id="workout-details" className={`${showWorkoutDetails ? "grid" : "hidden"} mt-3 min-w-0 gap-3 rounded-xl border border-slate-200 p-3 sm:mt-0 sm:grid sm:grid-cols-2`}>
            <label className="grid min-w-0 gap-1 text-sm text-muted">
              Название тренировки
              <input maxLength={80} value={title} onChange={event => setTitle(event.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base" />
            </label>
            <label className="grid min-w-0 gap-1 text-sm text-muted">
              Дата тренировки
              <input value={date} onChange={event => setDate(event.target.value)} type="date" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base" />
            </label>
            <label className="grid min-w-0 gap-1 text-sm text-muted sm:col-span-2">
              Фаза тренировки
              <select value={phase ?? ""} onChange={event => {
                const value = event.currentTarget.value;
                setPhase(isWorkoutPhase(value) ? value : null);
              }} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base">
                <option value="">Без отметки</option>
                {WORKOUT_PHASE_KEYS.map(key => <option key={key} value={key}>{WORKOUT_PHASES[key].label} неделя</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-sm text-muted sm:col-span-2">
              Заметки
              <textarea rows={2} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} className="w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-base" />
            </label>
          </div>
          <h3 className="mb-2 mt-5 font-black">Упражнения</h3>
          <div className="space-y-3">
            {exerciseDrafts.map((exercise, exerciseIndex) => {
              const canRemoveSet = exercise.sets.length > 1;
              const setColumns = canRemoveSet
                ? "grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem]"
                : "grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1fr)]";
              return <section key={exercise.id} className="min-w-0 rounded-2xl border border-slate-200 p-3 sm:p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mint text-sm font-bold text-forest">{exerciseIndex + 1}</span>
                  <select aria-label="Группа мышц" value={exercise.muscle} onChange={event => updateExerciseCategory(exercise.id, event.target.value)}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-base">
                    {CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
                  </select>
                  {exerciseDrafts.length > 1 && <button type="button" onClick={() => removeExerciseDraft(exercise.id)}
                    className="h-11 w-11 shrink-0 rounded-lg text-lg text-muted" aria-label="Удалить упражнение">×</button>}
                </div>
                <div className="relative mt-2 rounded-xl focus-within:ring-2 focus-within:ring-[#a78bfa]">
                  <span aria-hidden="true" className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold sm:hidden">
                    <span className="min-w-0 [overflow-wrap:anywhere]">{exercise.name || "Выбери упражнение"}</span>
                    <span className="shrink-0 text-forest">▾</span>
                  </span>
                  <select value={exercise.name} onChange={event => updateExercise(exercise.id, event.target.value)} aria-label="Упражнение"
                    className="absolute inset-0 h-full w-full min-w-0 opacity-0 sm:static sm:h-auto sm:min-h-11 sm:rounded-xl sm:border sm:border-slate-200 sm:px-3 sm:py-2 sm:opacity-100">
                    <option value="">Выбери упражнение</option>
                    {exercise.name && !catalog.some(item => item.name === exercise.name && item.muscle === exercise.muscle) && <option>{exercise.name}</option>}
                    {catalog.filter(item => item.muscle === exercise.muscle).map(item => <option key={item.id} value={item.name}>{item.name}</option>)}
                  </select>
                </div>
                <div className="mt-4 space-y-2">
                  <div aria-hidden="true" className={`grid ${setColumns} gap-2 text-xs font-bold text-muted`}>
                    <span className="text-center">№</span><span>Вес, кг</span><span>Повторы</span>
                  </div>
                  {exercise.sets.map((set, setIndex) => <div key={setIndex} className={`grid ${setColumns} items-center gap-2`}>
                    <span className="text-center text-sm text-muted">{setIndex + 1}</span>
                    <input aria-label={`Вес, подход ${setIndex + 1}`} value={set.weight} onChange={event => updateSet(exercise.id, setIndex, "weight", event.target.value)}
                      type="number" inputMode="decimal" min="0" step="any" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-2 py-2 text-base" />
                    <input aria-label={`Повторения, подход ${setIndex + 1}`} value={set.reps} onChange={event => updateSet(exercise.id, setIndex, "reps", event.target.value)}
                      type="number" inputMode="numeric" min="1" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-2 py-2 text-base" />
                    {canRemoveSet && <button type="button" aria-label={`Удалить подход ${setIndex + 1}`} onClick={() => removeSet(exercise.id, setIndex)}
                      className="h-11 w-11 rounded-lg text-lg text-muted">×</button>}
                  </div>)}
                  <button type="button" disabled={exercise.sets.length >= 30} onClick={() => addSet(exercise.id)}
                    className="min-h-11 rounded-xl bg-mint px-3 text-sm font-bold text-forest">+ Подход</button>
                </div>
              </section>;
            })}
          </div>
          <button type="button" disabled={exerciseDrafts.length >= 20} onClick={addExerciseDraft}
            className="mt-4 min-h-11 w-full rounded-xl border border-forest px-3 py-2.5 text-sm font-bold text-forest sm:w-auto">+ Добавить упражнение</button>
        </fieldset>
      </EditorDialog>}

      {confirmation && <ConfirmDialog message={confirmation.message} onCancel={() => setConfirmation(null)} onConfirm={() => { setConfirmation(null); confirmation.run(); }} />}

      <section aria-label="История тренировок" className="mt-5 grid items-start gap-4 xl:grid-cols-2">
        {list.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-muted sm:p-10 xl:col-span-2">
          <p>{calendarDay ? "На эту дату тренировок нет." : "Тренировок пока нет."}</p>
          <button type="button" disabled={saving} onClick={() => openForm()} className="mt-4 min-h-11 rounded-xl bg-forest px-4 py-2 font-bold text-white">{calendarDay ? "Добавить на эту дату" : "Создать тренировку"}</button>
        </div>}
        {list.map(workout => <article key={workout.id} className="rounded-2xl bg-white p-4 shadow-card sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-forest">{parseDay(workout.day)?.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}</p>
          <h3 className="mt-1 break-words text-xl font-black">{workout.title}</h3>
          {workout.phase && <p className="mt-1 text-sm" style={{ color: WORKOUT_PHASES[workout.phase].color }}>{WORKOUT_PHASES[workout.phase].label} неделя</p>}
          <details className="mt-3 rounded-xl bg-slate-50 p-3">
            <summary className="flex min-h-11 items-center text-sm font-bold text-forest">Упражнения и подходы ({workout.exercises.length})</summary>
            {workout.notes && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">{workout.notes}</p>}
            <ul className="mt-3 space-y-3">
              {workout.exercises.map(exercise => <li key={exercise.id}>
                <p className="break-words font-bold">{exercise.name}</p>
                <ol className="mt-1 list-inside list-decimal text-sm leading-relaxed text-muted">
                  {[...exercise.sets].sort((a, b) => a.setNumber - b.setNumber).map(set => <li key={set.id}>{set.weight} кг × {set.reps} повт.</li>)}
                </ol>
              </li>)}
            </ul>
          </details>
          <div className="mt-4 grid grid-cols-[1.5fr_1fr] gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button type="button" disabled={saving} onClick={() => openForm(workout)} className="min-h-11 rounded-lg border border-forest px-3 py-2 text-sm font-bold text-forest">Редактировать</button>
            <button type="button" disabled={saving} onClick={() => openForm(workout, true)} className="min-h-11 rounded-lg px-3 py-2 text-sm font-bold text-forest">Повторить</button>
            <button type="button" disabled={savingTemplate} onClick={() => saveTemplate(workout.id)} className="col-span-2 min-h-11 rounded-lg px-3 py-2 text-sm font-bold text-forest sm:col-span-1">Сохранить как шаблон</button>
            <button type="button" disabled={saving} onClick={() => setConfirmation({ message: "Удалить тренировку и её подходы?", run: () => void deleteWorkout(workout.id) })} className="col-span-2 min-h-11 rounded-lg px-3 py-2 text-sm font-bold text-red-400 hover:bg-red-500/10 sm:col-span-1">Удалить</button>
          </div>
        </article>)}
      </section>
      <footer className="mt-8"><a href="/api/export" download className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest px-3 py-2 text-center text-sm font-bold text-forest">Экспорт дневника (JSON)</a></footer>
    </div>
  </main>;
}
