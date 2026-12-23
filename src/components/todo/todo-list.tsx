// The To-Do List feature: add, edit, complete, and delete tasks.
// Tasks are saved in the browser via our useLocalStorage hook.
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useBilling } from "@/components/billing/use-billing";
import { printDailyPlan } from "@/components/reports/daily-plan-report";
import { createPortal } from "react-dom";
import { Pencil, Trash2, Check, X, Plus, Palette, Highlighter, Eraser, MousePointer2, Undo2, Redo2, Crown, LockKeyhole, Printer } from "lucide-react";
import { toast } from "sonner";
import {
  type Task,
  type Priority,
  STORAGE_KEYS,
  newId,
  todayKey,
} from "@/lib/app-data";
import { freeDrawingIds, premiumDrawingIds, isPremiumDrawing, drawings, CharacterDrawing, isDrawingId, drawingProgress, type DrawingId, type IllustrationArchive } from "@/components/drawings/character-drawing";
import { useDailyTasks, useLocalStorage } from "@/hooks/use-local-storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// How each priority looks as a colored badge.
const priorityBadge: Record<Priority, { label: string; variant: "destructive" | "default" | "secondary" }> = {
  high: { label: "High", variant: "destructive" },
  medium: { label: "Medium", variant: "default" },
  low: { label: "Low", variant: "secondary" },
};

// Used to sort tasks so higher priority shows first.
const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
type AnnotationStroke = {
  id: string;
  path: string;
  color: string;
  width: number;
  opacity: number;
  isEraser?: boolean;
};
function DrawingPicker({
  current,
  hasLinkedTasks,
  proActive,
  onChoose,
  onCancel,
}: {
  current: DrawingId | null;
  hasLinkedTasks: boolean;
  proActive: boolean;
  onChoose: (id: DrawingId) => void;
  onCancel: () => void;
}) {
  return (
    <Card className="w-full overflow-hidden rounded-[1.75rem] border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_5px_18px_rgba(115,82,55,0.06)]">
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-2xl text-[#493326]">{current ? "Change your drawing" : "Choose today’s drawing"}</CardTitle>
          {current && (
            <Button type="button" variant="outline" size="sm" className="rounded-full border-[#E9D9C8] text-[#765D49]" onClick={onCancel}>
              Keep current drawing
            </Button>
          )}
        </div>
        <p className="text-sm text-[#8B7868]">
          {current || hasLinkedTasks
            ? "Your tasks, completed progress and rewards stay with you. Linked sections will update to match the new character."
            : "Pick a character to bring to life as you complete your tasks today."}
        </p>
      </CardHeader>
      <CardContent className="px-4 pb-5 sm:px-5">
        {([ { title: "Free collection", ids: freeDrawingIds, premium: false }, { title: "Pro collection", ids: premiumDrawingIds, premium: true } ] as const).map((collection) => (
          <section key={collection.title} className={collection.premium ? "mt-6 border-t border-[#E9D9C8] pt-5" : ""}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#765D49]">{collection.premium && <Crown className="h-4 w-4 text-[#A77D35]"/>}{collection.title}</h3>
              {collection.premium && !proActive && <Link href="/pro" className="rounded-full bg-[#F7EDCF] px-3 py-1.5 text-xs font-medium text-[#82672D] hover:bg-[#F4E4B3]">Unlock Pro drawings</Link>}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {collection.ids.map((id) => {
                const selected = current === id;
                const locked = collection.premium && !proActive && !selected;
                const className = `relative flex min-w-0 flex-col items-center justify-end rounded-2xl border p-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#849E80] sm:p-3 ${selected ? "border-[#91AC88] bg-[#EFF3E8] ring-1 ring-[#91AC88]" : collection.premium ? "border-[#D6C28B] bg-[#FFF9E9] hover:bg-[#F7EDCF]" : "border-[#E9D9C8] bg-[#F7EFE5]/50 hover:border-[#B5A08C] hover:bg-[#F6EADB]"}`;
                const content = <>
                  {selected ? <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#DCE9D8] px-2 py-1 text-[10px] font-medium text-[#486646]"><Check className="h-3 w-3" aria-hidden="true"/> Selected</span> : locked ? <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#F5E5B8] px-2 py-1 text-[10px] font-medium text-[#82672D]"><LockKeyhole className="h-3 w-3"/> Pro</span> : collection.premium ? <span className="absolute right-2 top-2 rounded-full bg-[#F5E5B8] px-2 py-1 text-[10px] font-medium text-[#82672D]">Pro</span> : null}
                  <span className="mx-auto block w-full max-w-[170px] pt-5"><CharacterDrawing drawingId={id} isColored={() => true} bonusCount={3} sad={false}/></span>
                  <span className="mt-1 text-xs font-medium text-[#765D49] sm:text-sm">{drawings[id].title}</span>
                </>;
                return locked ? <Link key={id} href="/pro" aria-label={`Unlock ${drawings[id].title} with Pro`} className={className}>{content}</Link> : <button key={id} type="button" aria-pressed={selected} aria-label={`Choose ${drawings[id].title}`} onClick={() => onChoose(id)} className={className}>{content}</button>;
              })}
            </div>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

export function TodoList() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const refreshDate = () => setToday(todayKey());
    refreshDate();
    const timer = window.setInterval(refreshDate, 30000);
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);
  // A remount at the local day boundary prevents the previous day's drawing
  // links, annotation layer or finish lock from being written to the new date.
  return <DailyTodoList key={today} today={today} />;
}

function DailyTodoList({ today }: { today: string }) {
  const { active: proActive } = useBilling();
  const portraitRef = useRef<HTMLDivElement>(null);
  // The saved list of tasks (persists in localStorage).
  const { value: tasks, setValue: setTasks, loaded: tasksLoaded } = useDailyTasks(today);
  const { value: dailyArchives, setValue: setDailyArchives, loaded: archivesLoaded } = useLocalStorage<IllustrationArchive[]>(
    STORAGE_KEYS.dailyArchives,
    [],
  );

  const { value: selectedDrawing, setValue: setSelectedDrawing, loaded: drawingChoiceReady } = useLocalStorage<DrawingId | null>(
    `daily-planner-drawing-choice-${today}`,
    null,
  );
  const [showDrawingPicker, setShowDrawingPicker] = useState(false);
  const plannerTop = useRef<HTMLDivElement>(null);
  const chosenDrawingId = isDrawingId(selectedDrawing) ? selectedDrawing : null;

  // Form state for adding a new task.
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");

  // State for editing an existing task (which one, and the edited text).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const { value: taskSections, setValue: setTaskSections, loaded: sectionsReady } = useLocalStorage<Record<string, string>>(`daily-planner-task-sections-${today}`, {});
  const { value: dayFinished, setValue: setDayFinished, loaded: dayFinishReady } = useLocalStorage<boolean>(`daily-planner-day-finished-${today}`, false);
  const [showFinishReview, setShowFinishReview] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const savedArchive = dailyArchives.find((archive) => archive.date === today);
  const finishOutcome = savedArchive?.status ?? null;
  const savedDrawingId = savedArchive?.drawingId;
  // Finished days keep the archived illustration; an open day uses the user's
  // explicit selection. Legacy finalized days predate the picker.
  const drawingId: DrawingId = dayFinished
    ? (isDrawingId(savedDrawingId) ? savedDrawingId : chosenDrawingId ?? "old-man")
    : chosenDrawingId ?? "old-man";
  const drawingSections = drawings[drawingId].sections;

  function scrollToPlannerTop() {
    window.requestAnimationFrame(() => {
      plannerTop.current?.focus({ preventScroll: true });
      plannerTop.current?.scrollIntoView({ block: "start" });
    });
  }

  function chooseDrawing(id: DrawingId) {
    if (dayFinished || (isPremiumDrawing(id) && !proActive && id !== chosenDrawingId)) return;
    // Slot IDs are shared across all illustrations; keep the existing
    // links, completed tasks, reward count, and annotation layer unchanged.
    setSelectedDrawing(id);
    setShowDrawingPicker(false);
    setShowFinishReview(false);
    scrollToPlannerTop();
  }

  function openDrawingPicker() {
    if (dayFinished) return;
    setShowDrawingPicker(true);
    scrollToPlannerTop();
  }

  function closeDrawingPicker() {
    setShowDrawingPicker(false);
    scrollToPlannerTop();
  }

  function finalizeDay(status: "complete" | "incomplete") {
    const archive: IllustrationArchive = {
      date: today,
      drawingId,
      tasks: tasks.map((task) => ({ ...task })),
      taskSections: { ...taskSections },
      completedCount,
      totalTasks: tasks.length,
      status,
      finalizedAt: new Date().toISOString(),
    };
    setDailyArchives((current) => [...current.filter((item) => item.date !== today), archive]);
    setShowFinishReview(false);
    setDayFinished(true);
    setEditingId(null);
    setActiveStroke(null);
    setShowCelebration(true);
    if (status === "complete") {
      toast.success("Your day is complete! Beautiful work!");
    } else {
      toast("Your day has been saved. Tomorrow is a fresh start.");
    }
  }

  function reopenDay() {
    // Retain the illustration that was visible in the finalized snapshot, even
    // for a legacy day with no separately saved choice.
    setSelectedDrawing(drawingId);
    setShowDrawingPicker(false);
    setDailyArchives((current) => current.filter((item) => item.date !== today));
    setDayFinished(false);
    setShowFinishReview(false);
    setShowCelebration(false);
    toast.success("Your day is open again.");
  }

  useEffect(() => {
    if (!showCelebration) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setShowCelebration(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [showCelebration]);

  function finishDay() {
    if (dayFinished) return;
    if (allTasksCompleted) {
      finalizeDay("complete");
      return;
    }
    if (!showFinishReview) {
      setShowFinishReview(true);
      return;
    }
    finalizeDay("incomplete");
  }


  function assignDrawingSection(taskId: string, sectionId: string) {
    if (dayFinished) return;
    setTaskSections((current) => {
      const next = Object.fromEntries(Object.entries(current).filter(([id, section]) => id !== taskId && section !== sectionId));
      if (sectionId) next[taskId] = sectionId;
      return next;
    });
  }

  const [drawingTool, setDrawingTool] = useState<"select" | "pen" | "highlighter" | "eraser">("select");
  const [drawingColor, setDrawingColor] = useState("#EFA4A4");
  const [penSize, setPenSize] = useState(3.5);
  const [highlighterSize, setHighlighterSize] = useState(18);
  const [eraserSize, setEraserSize] = useState(22);
  const { value: strokes, setValue: setStrokes } = useLocalStorage<AnnotationStroke[]>(`daily-planner-annotations-${today}`, []);
  const [redoStrokes, setRedoStrokes] = useState<AnnotationStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<AnnotationStroke | null>(null);
  function annotationPoint(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1000, ((event.clientX - rect.left) / rect.width) * 1000)),
      y: Math.max(0, Math.min(600, ((event.clientY - rect.top) / rect.height) * 600)),
    };
  }

  function startAnnotation(event: React.PointerEvent<SVGSVGElement>) {
    if (dayFinished || drawingTool === "select") return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = annotationPoint(event);
    const isEraser = drawingTool === "eraser";
    setActiveStroke({
      id: `stroke-${Date.now()}`,
      path: `M ${point.x} ${point.y}`,
      color: isEraser ? "#000000" : drawingColor,
      width: isEraser ? eraserSize : drawingTool === "highlighter" ? highlighterSize : penSize,
      opacity: drawingTool === "highlighter" ? 0.28 : 0.95,
      isEraser,
    });
  }

  function moveAnnotation(event: React.PointerEvent<SVGSVGElement>) {
    if (dayFinished || !activeStroke || drawingTool === "select") return;
    const point = annotationPoint(event);
    setActiveStroke((current) => current ? { ...current, path: `${current.path} L ${point.x} ${point.y}` } : null);
  }

  function finishAnnotation() {
    if (dayFinished || !activeStroke) return;
    setStrokes((current) => [...current, activeStroke]);
    setRedoStrokes([]);
    setActiveStroke(null);
  }

  function undoAnnotation() {
    if (dayFinished) return;
    setStrokes((current) => {
      if (!current.length) return current;
      setRedoStrokes((redo) => [...redo, current[current.length - 1]]);
      return current.slice(0, -1);
    });
  }

  function redoAnnotation() {
    if (dayFinished) return;
    setRedoStrokes((current) => {
      if (!current.length) return current;
      setStrokes((existing) => [...existing, current[current.length - 1]]);
      return current.slice(0, -1);
    });
  }


  // ---------- Actions ----------

  function addTask() {
    if (dayFinished) return;
    const trimmed = title.trim();
    if (!trimmed) return; // ignore empty input

    const task: Task = {
      id: newId(),
      title: trimmed,
      completed: false,
      priority,
      createdAt: new Date().toISOString(),
    };
    setTasks([task, ...tasks]); // add to the top
    setTitle(""); // clear the input
    setPriority("medium"); // reset priority
    toast.success("Task added");
  }

  function toggleTask(id: string) {
    if (dayFinished) return;
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    if (!task.completed && !taskSections[id] && hasAvailableSection(id)) {
      toast.error("Please choose a drawing section first.");
      return;
    }
    setTasks(
      tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              // Record when it was completed (for the dashboard/charts).
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t,
      ),
    );
  }

  function deleteTask(id: string) {
    if (dayFinished) return;
    setTasks(tasks.filter((t) => t.id !== id));
    setTaskSections((current) => Object.fromEntries(Object.entries(current).filter(([taskId]) => taskId !== id)));
    toast("Task deleted");
  }

  function startEdit(task: Task) {
    if (dayFinished) return;
    setEditingId(task.id);
    setEditText(task.title);
  }

  function saveEdit() {
    if (dayFinished) return;
    const trimmed = editText.trim();
    if (trimmed) {
      setTasks(
        tasks.map((t) => (t.id === editingId ? { ...t, title: trimmed } : t)),
      );
    }
    setEditingId(null);
    setEditText("");
  }

  // ---------- Derived values ----------

  const { completedCount, coloredSectionsCount, hasAvailableSection, bonusTasks, bonusCompletedCount, allTasksCompleted } = drawingProgress(drawingId, tasks, taskSections);
  // Sort: unfinished first, then by priority, then newest first.
  const sortedTasks = [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.priority !== b.priority)
      return priorityRank[a.priority] - priorityRank[b.priority];
    return b.createdAt.localeCompare(a.createdAt);
  });

  const isColored = (id: string) => (dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === id && task.completed);
  const portrait = <CharacterDrawing drawingId={drawingId} isColored={isColored} bonusCount={bonusCompletedCount} sad={dayFinished && finishOutcome === "incomplete"} />;

  function exportDay() {
    if (!proActive) return;
    const sections = Object.fromEntries(drawingSections.map((section) => [section.id, section.label]));
    const outcome = dayFinished ? (finishOutcome ?? (allTasksCompleted ? "complete" : "incomplete")) : "draft";
    const ok = printDailyPlan({
      date: today, drawingTitle: drawings[drawingId].title, tasks: sortedTasks,
      taskSections, sectionLabels: sections, status: outcome,
      coloredCount: outcome === "complete" ? 7 : coloredSectionsCount, bonusCount: bonusCompletedCount,
    }, portraitRef.current?.querySelector("svg") ?? null);
    if (!ok) toast.error("Allow pop-ups to save your daily planner as PDF.");
  }

  // Wait for the saved selection and finalization state before opening the
  // picker, so refreshes never replace a completed day's archived picture.
  if (!drawingChoiceReady || !tasksLoaded || !archivesLoaded || !sectionsReady || !dayFinishReady) {
    return <div className="mx-auto w-full max-w-4xl py-6 text-center text-sm text-muted-foreground" role="status">Loading your day…</div>;
  }

  if (!dayFinished && (!chosenDrawingId || showDrawingPicker)) {
    return (
      <div ref={plannerTop} tabIndex={-1} className="mx-auto w-full max-w-4xl scroll-mt-6 focus:outline-none">
        <DrawingPicker
          current={chosenDrawingId}
          proActive={proActive}
          hasLinkedTasks={tasks.some((task) => !!taskSections[task.id])}
          onChoose={chooseDrawing}
          onCancel={closeDrawingPicker}
        />
      </div>
    );
  }

  return (
    <div ref={plannerTop} tabIndex={-1} className="mx-auto flex w-full min-w-0 max-w-4xl scroll-mt-6 flex-col gap-3 focus:outline-none sm:gap-6">
      {/* Daily illustration is displayed beside the task list below. */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E9D9C8] bg-[#FFFCF6] px-3 py-2 text-sm text-[#765D49] sm:px-4 sm:py-3">
        <span className="flex items-center gap-2 font-medium"><Crown className="h-4 w-4 shrink-0 text-[#A77D35]"/> <span className="sm:hidden">Daily plan & drawing</span><span className="hidden sm:inline">Save your daily plan & drawing</span></span>
        {proActive ? <Button type="button" variant="outline" className="rounded-full border-[#D6C28B] bg-[#FFF9E9] text-[#765D49]" onClick={exportDay}><Printer className="h-4 w-4"/> Export PDF</Button> : <Link href="/pro" className="flex items-center gap-1.5 rounded-full bg-[#F7EDCF] px-3 py-1.5 text-xs font-medium text-[#82672D]"><LockKeyhole className="h-3.5 w-3.5"/> PDF · Pro</Link>}
      </div>

      {/* ---------- Add-task card ---------- */}
      <fieldset disabled={dayFinished} className="contents">
      <Card className="w-full max-sm:gap-2 max-sm:py-3">
        <CardHeader className="max-sm:px-3">
          <CardTitle>Add a task</CardTitle>
        </CardHeader>
        <CardContent className="max-sm:px-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:gap-3">
            <Input
              className="col-span-2 h-9 sm:flex-1"
              placeholder="What do you need to do?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              // Pressing Enter adds the task.
              onKeyDown={(e) => {
                if (e.key === "Enter") addTask();
              }}
            />
            {/* Native dropdown for priority (simple and reliable). */}
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="h-9 min-w-0 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
              aria-label="Priority"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <Button onClick={addTask} className="h-9 px-4">
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>
      </fieldset>

      {/* ---------- Personal annotation tools ---------- */}
      <fieldset disabled={dayFinished} className="contents">
      <Card className="w-full rounded-2xl border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_3px_12px_rgba(115,82,55,0.04)] max-sm:py-0">
        <CardContent className="flex flex-wrap items-center gap-1.5 p-3 sm:gap-2">
          <span className="mr-1 basis-full text-sm font-medium text-[#765D49] sm:basis-auto">Customize your list</span>
          <Button type="button" size="icon" variant={drawingTool === "select" ? "secondary" : "ghost"} onClick={() => setDrawingTool("select")} aria-label="Select" title="Select"><MousePointer2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "pen" ? "secondary" : "ghost"} onClick={() => setDrawingTool("pen")} aria-label="Pencil" title="Pencil"><Pencil className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "highlighter" ? "secondary" : "ghost"} onClick={() => setDrawingTool("highlighter")} aria-label="Highlighter" title="Highlighter"><Highlighter className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "eraser" ? "secondary" : "ghost"} onClick={() => setDrawingTool("eraser")} aria-label="Eraser" title="Eraser (removes latest mark)"><Eraser className="h-4 w-4" /></Button>
          <span className="mx-1 hidden h-6 w-px bg-[#E9D9C8] sm:block" />
          <div className="flex shrink-0 items-center gap-1.5" aria-label="Pastel colors">
            {["#EFA4A4", "#F5C99C", "#F6E5A0", "#BBD9BD", "#B8D2ED", "#D7C2EB"].map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setDrawingColor(color)}
                aria-label={`Choose color ${color}`}
                title={`Choose color ${color}`}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${drawingColor === color ? "scale-110 border-[#765D49] ring-1 ring-[#E9D9C8]" : "border-white shadow-sm hover:scale-105"}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <span className="mx-1 hidden h-6 w-px bg-[#E9D9C8] sm:block" />
          <div className={`items-center gap-1.5 ${drawingTool === "pen" ? "flex" : "hidden sm:flex"}`} aria-label="Pen size">
            <span className="text-xs text-[#8B7868]">Pen</span>
            {[{label:"Small",value:2.2,dot:4},{label:"Medium",value:3.5,dot:7},{label:"Large",value:6,dot:10}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setPenSize(size.value); setDrawingTool("pen"); }} title={`Pen size: ${size.label}`} aria-label={`Pen size ${size.label}`} className={`grid h-7 w-7 place-items-center rounded-full ${penSize === size.value ? "bg-[#F7E5DF] ring-1 ring-[#C58B7B]" : "hover:bg-[#F7EFE5]"}`}>
                <span className="rounded-full bg-[#765D49]" style={{ width:size.dot, height:size.dot }} />
              </button>
            ))}
          </div>
          <div className={`items-center gap-1.5 ${drawingTool === "highlighter" ? "flex" : "hidden sm:flex"}`} aria-label="Highlighter size">
            <span className="text-xs text-[#8B7868]">Highlighter</span>
            {[{label:"Thin",value:12,width:12},{label:"Medium",value:18,width:19},{label:"Thick",value:26,width:26}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setHighlighterSize(size.value); setDrawingTool("highlighter"); }} title={`Highlighter size: ${size.label}`} aria-label={`Highlighter size ${size.label}`} className={`grid h-7 w-8 place-items-center rounded-full ${highlighterSize === size.value ? "bg-[#F7E5DF] ring-1 ring-[#C58B7B]" : "hover:bg-[#F7EFE5]"}`}>
                <span className="h-2 rounded-full bg-[#D99A8F]" style={{ width:size.width }} />
              </button>
            ))}
          </div>
          <div className={`items-center gap-1.5 ${drawingTool === "eraser" ? "flex" : "hidden sm:flex"}`} aria-label="Eraser size">
            <span className="text-xs text-[#8B7868]">Eraser</span>
            {[{label:"Small",value:12},{label:"Medium",value:22},{label:"Large",value:34}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setEraserSize(size.value); setDrawingTool("eraser"); }} title={`Eraser size: ${size.label}`} aria-label={`Eraser size ${size.label}`} className={`rounded-full px-1.5 py-1 text-[10px] ${eraserSize === size.value ? "bg-[#F7E5DF] text-[#765D49] ring-1 ring-[#C58B7B]" : "text-[#8B7868] hover:bg-[#F7EFE5]"}`}>{size.label}</button>
            ))}
          </div>
          <span className="mx-1 hidden h-6 w-px bg-[#E9D9C8] sm:block" />
          <Button type="button" size="icon" variant="ghost" onClick={undoAnnotation} disabled={!strokes.length} aria-label="Undo" title="Undo"><Undo2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" onClick={redoAnnotation} disabled={!redoStrokes.length} aria-label="Redo" title="Redo"><Redo2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" onClick={() => { setStrokes([]); setRedoStrokes([]); }} disabled={!strokes.length} aria-label="Clear marks" title="Clear marks"><Trash2 className="h-4 w-4" /></Button>
          <span className="ml-auto basis-full text-xs text-[#9A8572] sm:basis-auto">{drawingTool === "select" ? "Choose a tool to draw on your task list" : drawingTool === "eraser" ? "Tap to erase the latest mark" : "Draw directly over your task list"}</span>
        </CardContent>
      </Card>
      </fieldset>

      {/* ---------- Daily drawing + task list ---------- */}
      <div className="grid w-full min-w-0 grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] items-start gap-2.5 max-[300px]:grid-cols-1 sm:gap-4 lg:grid-cols-[minmax(260px,0.78fr)_minmax(0,1.22fr)] lg:gap-6">
      <Card className="min-w-0 overflow-hidden rounded-[1.75rem] border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_5px_18px_rgba(115,82,55,0.06)] max-sm:gap-2 max-sm:rounded-2xl max-sm:py-3">
        <CardHeader className="min-w-0 pb-2 max-sm:px-2 max-sm:pb-0">
          <CardTitle className="text-sm font-semibold text-[#493326] sm:text-xl">Today&apos;s drawing</CardTitle>
          <p className="text-xs leading-snug text-[#8B7868] sm:text-sm">{drawings[drawingId].title}<span className="hidden sm:inline"> · Complete tasks to add color.</span></p>
          {!dayFinished && (
            <Button type="button" size="sm" variant="outline" className="mt-1 h-auto min-h-8 w-full max-w-full whitespace-normal rounded-full border-[#E9D9C8] px-1.5 py-1 text-xs leading-tight text-[#765D49] hover:bg-[#F7EFE5] sm:mt-2 sm:w-fit sm:px-2.5" onClick={openDrawingPicker}>
              Change drawing
            </Button>
          )}
        </CardHeader>
        <CardContent className="min-w-0 px-2 pb-1 sm:px-4 sm:pb-5">
          <div ref={portraitRef} className="min-w-0">{portrait}</div>
          <div className="mt-2 rounded-xl bg-[#F7EFE5] px-1.5 py-2 text-center sm:mt-3 sm:px-3">
            <p className="text-xs font-medium leading-snug text-[#765D49] sm:text-sm">{dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted)) ? "7" : coloredSectionsCount} of 7 sections colored</p>
            <p className="mt-0.5 hidden text-xs text-[#9A8572] sm:block">Your completed tasks bring the portrait to life.</p>
            <div className="mt-2 flex min-w-0 flex-col items-center gap-2 sm:mt-3">
              {dayFinished ? (
                <div className={`w-full min-w-0 rounded-xl px-1 py-2 text-center sm:rounded-2xl sm:px-4 sm:py-3 ${finishOutcome === "complete" ? "bg-[#E7F1E5]" : "bg-[#F8E8E2]"}`}>
                  <div className={`mb-1 text-3xl ${finishOutcome === "complete" ? "animate-bounce" : "animate-pulse"}`}>
                    {finishOutcome === "complete" ? "🎉✨🥳" : "🥺💧"}
                  </div>
                  <p className={`text-sm font-semibold ${finishOutcome === "complete" ? "text-[#557A5D]" : "text-[#A66F64]"}`}>
                    {finishOutcome === "complete" ? "Wonderful! You completed your day!" : "Day finalized — not every task was completed."}
                  </p>
                  <p className="mt-1 text-xs text-[#8B7868]">Your day has been saved to your progress history. This list is now read-only.</p>
                  <Button type="button" variant="outline" className="mt-3 h-auto min-h-8 w-full max-w-full whitespace-normal rounded-full px-1 py-1 text-xs leading-tight sm:w-auto sm:px-2.5 sm:text-sm" onClick={reopenDay}>Reopen day</Button>
                </div>
              ) : showFinishReview ? (
                <div className="w-full min-w-0 rounded-xl border border-[#E6C6B9] bg-[#FFF5F0] p-1.5 text-left sm:rounded-2xl sm:p-3">
                  <p className="font-semibold text-[#9E6258]">Some tasks are still unfinished.</p>
                  <p className="mt-1 text-xs text-[#8B7868]">Your drawing is not complete yet. These tasks will be saved as unfinished:</p>
                  {tasks.filter((task) => !task.completed).length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-3 text-xs text-[#765D49] [overflow-wrap:anywhere] sm:pl-5 sm:text-sm">
                      {tasks.filter((task) => !task.completed).map((task) => <li key={task.id}>{task.title}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#765D49]">You haven't added any tasks today.</p>
                  )}
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowFinishReview(false)} className="h-auto min-h-8 w-full max-w-full whitespace-normal rounded-full border-[#D8B9AC] px-1 py-1 text-xs leading-tight text-[#765D49] sm:w-auto sm:px-2.5 sm:text-sm">Go back to my tasks</Button>
                    <Button type="button" onClick={() => finalizeDay("incomplete")} className="h-auto min-h-8 w-full max-w-full whitespace-normal rounded-full bg-[#D99A8F] px-1 py-1 text-xs leading-tight text-white hover:bg-[#C98579] sm:w-auto sm:px-2.5 sm:text-sm">Finish your day</Button>
                  </div>
                  <p className="mt-2 text-center text-[11px] text-[#9A8572]">Once finalized, your task list will be locked and you won&apos;t be able to make changes.</p>
                </div>
              ) : (
                <>
                  <Button
                    type="button"
                    onClick={finishDay}
                    className="h-auto min-h-9 w-full max-w-full whitespace-normal rounded-full bg-[#E7EBDD] px-1 py-1 text-xs leading-tight text-[#526448] hover:bg-[#DCE5D3] sm:w-auto sm:px-5 sm:text-sm"
                  >
                    Finish your day
                  </Button>
                  <span className="text-center text-[11px] text-[#9A8572]">
                    <span className="sm:hidden">Finishing locks your tasks.</span><span className="hidden sm:inline">Once you finish your day, your task list will be locked and you won&apos;t be able to make changes.</span>
                  </span>
                </>
              )}
            </div>
            {bonusTasks.length > 0 && (
              <p className="mt-2 border-t border-[#E9D9C8] pt-2 text-xs text-[#8B7868]">
                Bonus details unlocked: {Math.min(bonusCompletedCount, 3)} of 3
                {bonusTasks.length > 3 ? " · Extra tasks still count toward your daily progress." : ""}
              </p>
            )}
          </div>
          <div className="mt-2 grid grid-cols-1 overflow-hidden rounded-xl border border-[#E9D9C8] bg-white/40 sm:mt-3 sm:flex sm:flex-wrap sm:justify-center sm:gap-2 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent">
            {drawingSections.map((section) => (
              <span key={section.id} className="inline-flex min-h-6 min-w-0 max-w-full items-center gap-1.5 border-b border-[#E9D9C8]/70 px-2 py-1 text-[10px] leading-tight text-[#765D49] last:border-b-0 sm:min-h-0 sm:rounded-full sm:border sm:border-[#E9D9C8] sm:bg-white/70 sm:last:border-b">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{backgroundColor: (dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === section.id && task.completed) ? section.color : "#E8DED2"}} />
                <span className="min-w-0 [overflow-wrap:anywhere]">{section.label}</span>
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ---------- Task list card ---------- */}
      <Card className="w-full min-w-0 max-sm:gap-2 max-sm:py-3">
        <CardHeader className="min-w-0 max-sm:px-2">
          <CardTitle className="flex flex-wrap items-center justify-between gap-1 text-sm sm:text-base">
            <span>Your tasks</span>
            <span className="text-xs font-normal text-muted-foreground sm:text-sm">
              {completedCount} of {tasks.length} done
            </span>
          </CardTitle>
        </CardHeader>
        <fieldset disabled={dayFinished} className="contents">
        <div className="relative min-w-0">
        <CardContent className="@container/tasks min-w-0 max-sm:px-1.5">
          {tasks.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              No tasks yet. Add your first task above!
            </p>
          ) : (
            <ul className="space-y-2">
              {sortedTasks.map((task) => (
                <li
                  key={task.id}
                  className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-1 gap-y-1.5 rounded-lg border p-1.5 @min-[26rem]/tasks:flex @min-[26rem]/tasks:gap-3 @min-[26rem]/tasks:p-3"
                >
                  {/* Complete/uncomplete checkbox */}
                  <Checkbox
                    className="col-start-1 row-start-1 shrink-0"
                    checked={task.completed}
                    onCheckedChange={() => toggleTask(task.id)}
                    aria-label="Toggle complete"
                  />

                  {editingId === task.id ? (
                    // ----- Edit mode: show an input + save/cancel -----
                    <>
                      <Input
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        className="col-span-3 row-start-1 min-w-0 @min-[26rem]/tasks:flex-1"
                      />
                      <Button size="icon" variant="ghost" className="col-start-3 row-start-2 size-8" onClick={saveEdit} aria-label="Save">
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="col-start-4 row-start-2 size-8"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </>
                  ) : (
                    // ----- Normal mode: show title, priority, actions -----
                    <>
                      <span
                        dir="auto"
                        className={
                          "col-span-3 row-start-1 min-w-0 text-sm leading-snug [overflow-wrap:anywhere] @min-[26rem]/tasks:flex-1 " +
                          (task.completed
                            ? "text-muted-foreground line-through"
                            : "")
                        }
                      >
                        {task.title}
                      </span>
                      {(
                        drawingSections.some((section) =>
                          taskSections[task.id] === section.id ||
                          !tasks.some((assignedTask) => assignedTask.id !== task.id && taskSections[assignedTask.id] === section.id)
                        )
                      ) ? (
                        <select
                          value={taskSections[task.id] || ""}
                          onChange={(e) => assignDrawingSection(task.id, e.target.value)}
                          aria-label={`Drawing section for ${task.title}`}
                          className="col-span-4 row-start-2 h-9 w-full min-w-0 rounded-md border border-[#E9D9C8] bg-[#FFFCF6] px-1.5 text-xs text-[#765D49] @min-[26rem]/tasks:h-8 @min-[26rem]/tasks:w-auto @min-[26rem]/tasks:max-w-[130px] @min-[26rem]/tasks:px-2"
                        >
                          <option value="">Choose section</option>
                          {drawingSections
                            .filter((section) =>
                              taskSections[task.id] === section.id ||
                              !tasks.some((assignedTask) => assignedTask.id !== task.id && taskSections[assignedTask.id] === section.id)
                            )
                            .map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
                        </select>
                      ) : (
                        <span className="col-span-4 row-start-2 inline-flex h-8 min-w-0 items-center justify-center rounded-full border border-[#E9D9C8] bg-[#F7EFE5] px-2 text-xs font-medium text-[#9A765C] @min-[26rem]/tasks:min-w-[110px] @min-[26rem]/tasks:px-3">Reward</span>
                      )}
                      <Badge variant={priorityBadge[task.priority].variant} className="col-span-2 row-start-3 max-w-full px-1.5 text-[10px] @min-[26rem]/tasks:px-2 @min-[26rem]/tasks:text-xs">
                        {priorityBadge[task.priority].label}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="col-start-3 row-start-3 size-8 max-[360px]:size-7"
                        onClick={() => startEdit(task)}
                        aria-label="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="col-start-4 row-start-3 size-8 max-[360px]:size-7"
                        onClick={() => deleteTask(task.id)}
                        aria-label="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
        <svg viewBox="0 0 1000 600" preserveAspectRatio="none"
          className={`absolute inset-0 z-10 h-full w-full ${dayFinished || drawingTool === "select" ? "pointer-events-none" : "cursor-crosshair touch-none"}`}
          onPointerDown={startAnnotation} onPointerMove={moveAnnotation}
          onPointerUp={finishAnnotation} onPointerCancel={finishAnnotation}
          aria-label="Personal drawing layer over task list">
          <defs>
            <mask id="annotation-eraser-mask">
              <rect x="0" y="0" width="1000" height="600" fill="white" />
              {strokes.filter((stroke) => stroke.isEraser).map((stroke) => <path key={stroke.id} d={stroke.path} fill="none" stroke="black" strokeWidth={stroke.width} strokeLinecap="round" strokeLinejoin="round" />)}
              {activeStroke?.isEraser && <path d={activeStroke.path} fill="none" stroke="black" strokeWidth={activeStroke.width} strokeLinecap="round" strokeLinejoin="round" />}
            </mask>
          </defs>
          <g mask="url(#annotation-eraser-mask)">
            {strokes.filter((stroke) => !stroke.isEraser).map((stroke) => <path key={stroke.id} d={stroke.path} fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeOpacity={stroke.opacity} strokeLinecap="round" strokeLinejoin="round" />)}
            {activeStroke && !activeStroke.isEraser && <path d={activeStroke.path} fill="none" stroke={activeStroke.color} strokeWidth={activeStroke.width} strokeOpacity={activeStroke.opacity} strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        </svg>
        {dayFinished && (
          <div className="pointer-events-none absolute inset-0 z-20 rounded-b-xl border-2 border-dashed border-[#D9C9B8]/70 bg-[#FFFDF8]/10">
            <span className="absolute right-1 top-1 max-w-[calc(100%-0.5rem)] rounded-full bg-[#F7EFE5]/95 px-1.5 py-1 text-center text-[10px] font-semibold text-[#765D49] shadow-sm sm:right-3 sm:top-3 sm:px-3 sm:text-xs">Read-only · Day finalized</span>
          </div>
        )}
        </div>
        </fieldset>
      </Card>
      </div>
      {showCelebration && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-[#493326]/25 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Day result">
          <style>{`
            @keyframes dp-arrive { from { opacity:0; transform:scale(.65) translateY(24px); } to { opacity:1; transform:scale(1) translateY(0); } }
            @keyframes dp-confetti { 0% { opacity:0; transform:translate(0,0) rotate(0); } 12% {opacity:1;} 48% {opacity:1; transform:translate(var(--dx),var(--dy)) rotate(240deg);} 100% {opacity:0; transform:translate(var(--dx),45vh) rotate(650deg);} }
            @media (prefers-reduced-motion: reduce) { .dp-arrive,.dp-confetti {animation:none !important;} .dp-confetti {display:none;} }
          `}</style>
          <div className="dp-arrive relative z-10 my-auto w-full max-w-md rounded-[2rem] border border-[#E9D9C8] bg-[#FFFCF6] p-6 text-center shadow-2xl" style={{animation:"dp-arrive .55s ease-out both"}}>
            <Button autoFocus type="button" variant="ghost" size="icon" className="absolute right-3 top-3" aria-label="Close celebration" onClick={() => setShowCelebration(false)}><X className="h-5 w-5"/></Button>
            <h2 className="text-2xl font-semibold text-[#493326]">{finishOutcome === "complete" ? "You did it!" : "Tomorrow is a fresh start"}</h2>
            <div className="mx-auto max-w-[min(330px,45vh)]">{portrait}</div>
            <p className="text-sm text-[#765D49]">{completedCount} of {tasks.length} tasks completed</p>
            <p className="mt-1 text-sm text-[#8B7868]">{finishOutcome === "complete" ? "Your beautiful drawing is complete!" : "Your progress is saved, even if your drawing is unfinished."}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={() => setShowCelebration(false)} className="rounded-full">Done</Button>
              <Button type="button" variant="outline" onClick={reopenDay} className="rounded-full">Reopen day</Button>
            </div>
          </div>
          {finishOutcome === "complete" && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
            {Array.from({length:64}, (_,i) => {
              const angle = (i / 64) * Math.PI * 2;
              return <span key={i} className="dp-confetti absolute left-1/2 top-1/2 rounded-sm" style={{width:6+i%7,height:5+i%9,backgroundColor:drawingSections[i%7].color,"--dx":`${Math.cos(angle)*(18+i%5*5)}vw`,"--dy":`${-12-Math.abs(Math.sin(angle))*34}vh`,animation:`dp-confetti ${2.2+i%5*.22}s ${i%9*.055}s ease-out both`} as React.CSSProperties}/>;
            })}
          </div>}
        </div>, document.body)}
    </div>
  );
}

