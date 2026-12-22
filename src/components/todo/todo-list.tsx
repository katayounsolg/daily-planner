// The To-Do List feature: add, edit, complete, and delete tasks.
// Tasks are saved in the browser via our useLocalStorage hook.
"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, Trash2, Check, X, Plus, Palette, Highlighter, Eraser, MousePointer2, Undo2, Redo2 } from "lucide-react";
import { toast } from "sonner";
import {
  type Task,
  type Priority,
  type DailyArchive,
  STORAGE_KEYS,
  newId,
  todayKey,
} from "@/lib/app-data";
import { useLocalStorage } from "@/hooks/use-local-storage";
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
const oldManSections = [
  { id: "hat", label: "Hat", color: "#EFA4A4" },
  { id: "brim", label: "Hat brim", color: "#F5C99C" },
  { id: "face", label: "Face", color: "#F6E5A0" },
  { id: "left-lens", label: "Left lens", color: "#B8D2ED" },
  { id: "right-lens", label: "Right lens", color: "#D7C2EB" },
  { id: "beard", label: "Beard", color: "#BBD9BD" },
  { id: "shirt", label: "Shirt", color: "#F5C99C" },
];


// Stable slot IDs keep today's existing task links intact when the illustration changes.
// The labels and colors are specific to the character.
const painterSections = [
  { id: "hat", label: "Beret", color: "#F8D38F" },
  { id: "brim", label: "Hair", color: "#BD9CCB" },
  { id: "face", label: "Face & skin", color: "#F6C8AC" },
  { id: "left-lens", label: "Earrings", color: "#EFA4B4" },
  { id: "right-lens", label: "Apron straps", color: "#B5C9AA" },
  { id: "beard", label: "Apron", color: "#C1A7A0" },
  { id: "shirt", label: "Shirt", color: "#F9DEA3" },
];

type DrawingId = "old-man" | "painter";
// Older archives predate daily character selection and represent the old man.
type IllustrationArchive = DailyArchive & { drawingId?: DrawingId };

function PainterDrawing({
  isColored,
  bonusCount,
  sad,
}: {
  isColored: (id: string) => boolean;
  bonusCount: number;
  sad: boolean;
}) {
  const color = (id: string) => isColored(id)
    ? painterSections.find((section) => section.id === id)?.color ?? "#FFFCF6"
    : "#FFFCF6";
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Painter girl with seven coloring sections" className="mx-auto h-auto w-full max-w-[330px]">
      <g stroke="#58483D" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Hair: side bun and back of the head. */}
        <path d="M104 150 C68 143 48 170 51 193 C54 222 83 239 110 222 C129 210 135 180 119 161 Z" fill={color("brim")}/>
        <path d="M94 108 C92 58 144 40 188 56 C224 68 244 99 237 147 L222 187 L110 185 Z" fill={color("brim")}/>
        {/* Skin includes the neck, both ears and the face. */}
        <path d="M137 194 L137 225 Q155 241 175 225 L175 194 Z" fill={color("face")}/>
        <path d="M98 131 C82 126 78 148 89 161 Q94 167 105 166 Z M224 130 C240 125 244 147 233 158 Q229 163 220 164 Z" fill={color("face")}/>
        <path d="M99 111 Q146 111 194 80 Q227 98 227 139 C226 176 195 207 161 208 C127 208 97 181 95 147 Q94 127 99 111 Z" fill={color("face")}/>
        {/* Shirt and sleeves. */}
        <path d="M137 222 Q103 226 82 247 L53 328 L260 328 L231 247 Q210 228 175 222 Q157 240 137 222 Z" fill={color("shirt")}/>
        <path d="M82 247 Q91 263 110 269 M231 247 Q222 263 204 269" fill="none" strokeWidth="2.5"/>
        {/* Two straps share one coloring section. */}
        <path d="M110 233 L124 228 L124 276 L110 276 Z M189 228 L203 233 L203 276 L189 276 Z" fill={color("right-lens")}/>
        {/* Apron with a softly rounded pocket. */}
        <path d="M103 270 L210 270 L216 328 L97 328 Z" fill={color("beard")}/>
        <path d="M139 292 L175 292 L175 303 Q175 316 157 316 Q139 316 139 303 Z" fill={color("beard")} strokeWidth="2.3"/>
        {/* Front hair has the same fill as the bun. */}
        <path d="M96 127 Q82 78 118 60 Q156 40 190 57 Q237 70 237 132 C211 124 197 111 183 88 C167 110 134 128 96 127 Z" fill={color("brim")}/>
        <path d="M110 113 Q143 108 164 86 M204 100 Q218 117 230 122" fill="none" strokeWidth="1.8" opacity=".45"/>
        {/* Tilted painter's beret. */}
        <path d="M115 58 L107 43" fill="none" strokeWidth="4"/>
        <path d="M66 118 C55 107 68 84 90 66 C116 43 153 25 184 25 C206 25 216 33 213 47 C208 67 180 87 150 104 C121 121 82 135 66 118 Z" fill={color("hat")}/>
        <path d="M78 115 C103 119 147 92 167 78" fill="none" strokeWidth="2" opacity=".36"/>
        {/* Both earrings color together. */}
        <circle cx="96" cy="166" r="7" fill={color("left-lens")}/>
        <circle cx="229" cy="163" r="5.5" fill={color("left-lens")}/>
        {/* Expression remains visible even before any task is linked. */}
        <path d={sad ? "M116 146 Q124 140 132 146 M188 146 Q196 140 204 146" : "M116 141 Q124 151 132 141 M188 141 Q196 151 204 141"} fill="none" strokeWidth="3"/>
        <path d={sad ? "M150 175 Q160 165 170 175" : "M151 170 Q160 179 169 170"} fill="none" strokeWidth="3"/>
        {isColored("face") && <g fill="#E9A5A0" stroke="none" opacity=".66"><ellipse cx="111" cy="158" rx="7" ry="3.5"/><ellipse cx="209" cy="158" rx="7" ry="3.5"/></g>}
      </g>
      {sad && <path className="motion-safe:animate-pulse" d="M205 147 Q195 162 205 166 Q215 162 205 147" fill="#8DBBE1"/>}
      {/* Reward 1: paintbrush. */}
      {bonusCount >= 1 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M27 273 L46 223 L52 226 L35 276 Q31 281 27 273 Z" fill="#B5C9AA"/>
          <path d="M46 223 L50 213 L58 216 L52 226 Z" fill="#B8C7D6"/>
          <path d="M50 213 C43 202 55 194 61 187 C62 200 68 207 58 216 Z" fill="#F4C698"/>
        </g>
      )}
      {/* Reward 2: a palette with pastel paints. */}
      {bonusCount >= 2 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinejoin="round">
          <path d="M14 302 C14 288 28 279 44 280 C64 280 78 292 76 307 Q75 316 64 315 Q57 313 57 320 C57 332 33 337 21 326 Q14 319 14 302 Z" fill="#F5D6A1"/>
          <circle cx="28" cy="298" r="4.5" fill="#EFA4B4" stroke="none"/>
          <circle cx="40" cy="290" r="4.5" fill="#B5C9AA" stroke="none"/>
          <circle cx="54" cy="292" r="4.5" fill="#BD9CCB" stroke="none"/>
          <circle cx="64" cy="302" r="4.5" fill="#B8D2ED" stroke="none"/>
          <ellipse cx="33" cy="319" rx="5.5" ry="4.5" fill="#FFFCF6"/>
        </g>
      )}
      {/* Reward 3: a little painted canvas on an easel. */}
      {bonusCount >= 3 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M281 233 L281 220 L286 220 L286 233 M266 305 L261 332 L267 332 L274 305 M292 305 L299 332 L305 332 L299 305" fill="#D8B18F"/>
          <rect x="255" y="232" width="54" height="71" rx="3" fill="#FAE3B8"/>
          <path d="M260 294 L260 283 L275 267 L286 282 L295 272 L304 282 L304 298 L260 298 Z" fill="#B5C9AA" stroke="none"/>
          <circle cx="292" cy="248" r="7" fill="#EFA4B4" stroke="none"/>
          <rect x="251" y="301" width="62" height="6" rx="2" fill="#D8B18F"/>
        </g>
      )}
    </svg>
  );
}

export function TodoList() {
  // The saved list of tasks (persists in localStorage).
  const { value: tasks, setValue: setTasks } = useLocalStorage<Task[]>(
    STORAGE_KEYS.tasks,
    [],
  );
  const { value: dailyArchives, setValue: setDailyArchives } = useLocalStorage<IllustrationArchive[]>(
    STORAGE_KEYS.dailyArchives,
    [],
  );

  // Form state for adding a new task.
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");

  // State for editing an existing task (which one, and the edited text).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [taskSections, setTaskSections] = useState<Record<string, string>>({});
  const [sectionsReady, setSectionsReady] = useState(false);
  const sectionStorageKey = `daily-planner-task-sections-${todayKey()}`;
  const [dayFinished, setDayFinished] = useState(false);
  const [dayFinishReady, setDayFinishReady] = useState(false);
  const [showFinishReview, setShowFinishReview] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [finishOutcome, setFinishOutcome] = useState<"complete" | "incomplete" | null>(null);
  const today = todayKey();
  const dayFinishStorageKey = `daily-planner-day-finished-${today}`;
  const savedDrawingId = dailyArchives.find((archive) => archive.date === today)?.drawingId;
  // The initial server/client render stays identical; select by the browser's
  // local weekday after loading saved drawing sections.
  const drawingId: DrawingId = !sectionsReady ? "old-man" : dayFinished
    ? (savedDrawingId ?? "old-man")
    : new Date(`${today}T12:00:00`).getDay() === 2 ? "painter" : "old-man";
  const drawingSections = drawingId === "painter" ? painterSections : oldManSections;

  useEffect(() => {
    try {
      setDayFinished(window.localStorage.getItem(dayFinishStorageKey) === "true");
    } catch {}
    setDayFinishReady(true);
  }, [dayFinishStorageKey]);

  useEffect(() => {
    if (!dayFinishReady) return;
    try {
      window.localStorage.setItem(dayFinishStorageKey, String(dayFinished));
    } catch {}
  }, [dayFinishReady, dayFinishStorageKey, dayFinished]);

  useEffect(() => {
    const savedArchive = dailyArchives.find((archive) => archive.date === today);
    if (savedArchive) setFinishOutcome(savedArchive.status);
  }, [dailyArchives, today]);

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
    let archivesToSave = dailyArchives;
    try {
      const storedArchives = window.localStorage.getItem(STORAGE_KEYS.dailyArchives);
      if (storedArchives) archivesToSave = JSON.parse(storedArchives) as IllustrationArchive[];
    } catch {}
    setDailyArchives([
      ...archivesToSave.filter((item) => item.date !== today),
      archive,
    ]);
    setFinishOutcome(status);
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
    setDailyArchives((current) => current.filter((item) => item.date !== today));
    setDayFinished(false);
    setFinishOutcome(null);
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


  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(sectionStorageKey);
      if (saved) setTaskSections(JSON.parse(saved) as Record<string, string>);
    } catch {}
    setSectionsReady(true);
  }, [sectionStorageKey]);

  useEffect(() => {
    if (!sectionsReady) return;
    try {
      window.localStorage.setItem(sectionStorageKey, JSON.stringify(taskSections));
    } catch {}
  }, [sectionsReady, sectionStorageKey, taskSections]);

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
  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
  const [redoStrokes, setRedoStrokes] = useState<AnnotationStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<AnnotationStroke | null>(null);
  const [annotationsReady, setAnnotationsReady] = useState(false);
  const annotationStorageKey = `daily-planner-annotations-${new Date().toISOString().slice(0, 10)}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(annotationStorageKey);
      if (saved) setStrokes(JSON.parse(saved) as AnnotationStroke[]);
    } catch {}
    setAnnotationsReady(true);
  }, [annotationStorageKey]);

  useEffect(() => {
    if (!annotationsReady) return;
    try {
      window.localStorage.setItem(annotationStorageKey, JSON.stringify(strokes));
    } catch {}
  }, [annotationsReady, annotationStorageKey, strokes]);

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

  const completedCount = tasks.filter((t) => t.completed).length;
  const coloredSectionsCount = drawingSections.filter((section) =>
    tasks.some((task) => taskSections[task.id] === section.id && task.completed),
  ).length;
  function hasAvailableSection(taskId: string) {
    return drawingSections.some((section) => !tasks.some((task) => task.id !== taskId && taskSections[task.id] === section.id));
  }
  const bonusTasks = tasks.filter((task) => !taskSections[task.id] && !hasAvailableSection(task.id));
  const bonusCompletedCount = bonusTasks.filter((task) => task.completed).length;
  const allTasksCompleted = tasks.length > 0 && completedCount === tasks.length && tasks.every((task) => !!taskSections[task.id] || !hasAvailableSection(task.id));



  // Sort: unfinished first, then by priority, then newest first.
  const sortedTasks = [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.priority !== b.priority)
      return priorityRank[a.priority] - priorityRank[b.priority];
    return b.createdAt.localeCompare(a.createdAt);
  });

  const isColored = (id: string) => (dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === id && task.completed);
  const portrait = drawingId === "painter" ? (
    <PainterDrawing isColored={isColored} bonusCount={bonusCompletedCount} sad={dayFinished && finishOutcome === "incomplete"} />
  ) : (
    <svg viewBox="0 0 320 370" role="img" aria-label="Minimal geometric portrait of an old man, with sections colored as tasks are completed" className="mx-auto h-auto w-full max-w-[330px]">
            <g stroke="#493D34" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M75 91 L91 39 L130 17 L205 17 L237 48 L251 91 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "hat" && task.completed) ? "#EFA4A4" : "#FFFCF6"} />
              <path d="M48 99 L77 83 L248 83 L276 101 L267 120 L54 120 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "brim" && task.completed) ? "#F5C99C" : "#FFFCF6"} />
              <path d="M82 112 L238 112 L229 202 L207 232 L160 250 L113 232 L91 202 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "face" && task.completed) ? "#F6E5A0" : "#FFFCF6"} />
              {/* Ears are part of the face section and color in with it. */}
              <path d="M82 145 L62 133 L57 166 L88 185 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "face" && task.completed) ? "#F6E5A0" : "#FFFCF6"}/>
              <path d="M238 145 L258 133 L263 166 L232 185 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "face" && task.completed) ? "#F6E5A0" : "#FFFCF6"}/>
              <path d="M91 145 L145 145 L149 178 L139 190 L96 190 L87 177 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "left-lens" && task.completed) ? "#B8D2ED" : "#FFFCF6"} />
              <path d="M175 145 L229 145 L233 177 L224 190 L181 190 L171 178 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "right-lens" && task.completed) ? "#D7C2EB" : "#FFFCF6"} />
              <path d="M149 163 L171 163 M160 163 L153 194 L166 194" fill="none"/>
              <path d="M91 197 L111 216 L130 224 L160 239 L190 224 L209 216 L229 197 L224 253 L195 282 L160 300 L125 282 L96 253 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "beard" && task.completed) ? "#BBD9BD" : "#FFFCF6"} />
              <path d="M96 276 L124 292 L160 315 L196 292 L224 276 L258 326 L62 326 Z" fill={(dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === "shirt" && task.completed) ? "#F5C99C" : "#FFFCF6"} />
              <path d="M124 292 L145 326 L160 315 L175 326 L196 292" fill="none"/>
              <path d={dayFinished && finishOutcome === "incomplete" ? "M143 217 Q160 204 177 217" : "M143 210 Q160 220 177 210"} fill="none"/>
            </g>
            {dayFinished && finishOutcome === "incomplete" && <path className="motion-safe:animate-pulse" d="M218 190 Q207 205 218 211 Q229 205 218 190" fill="#8DBBE1" />}
            <g fill="#493D34"><circle cx="115" cy="166" r="3.5"/><circle cx="205" cy="166" r="3.5"/></g>
            {bonusCompletedCount >= 1 && (
              <g stroke="#493D34" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                {/* Bonus reward 1: a small walking cane appears beside the character. */}
                <path d="M47 330 L47 258 C47 243 57 234 70 234 C82 234 89 242 89 253 C89 264 82 270 73 270 C66 270 61 265 61 258" fill="none" stroke="#B88A68" strokeWidth="8" />
                <path d="M47 330 L47 338" fill="none" stroke="#9D7054" strokeWidth="8" />
                <path d="M43 338 L51 338" fill="none" stroke="#765D49" strokeWidth="3" strokeLinecap="round" />
              </g>
            )}
            {bonusCompletedCount >= 2 && (
              <g stroke="#493D34" strokeWidth="2.5" strokeLinejoin="round">
                {/* Bonus reward 2: a pastel satchel appears at the character's side. */}
                <path d="M264 286 L304 286 L310 335 L259 335 Z" fill="#B8D2ED" />
                <path d="M273 286 Q273 265 286 265 Q299 265 299 286" fill="none" />
                <path d="M259 300 L310 300" fill="none" />
                <path d="M279 311 L291 311" stroke="#765D49" strokeWidth="4" strokeLinecap="round" />
              </g>
            )}
            {bonusCompletedCount >= 3 && (
              <g stroke="#493D34" strokeWidth="2" strokeLinejoin="round">
                {/* Bonus reward 3: a tiny flower decorates the hat. */}
                <path d="M229 38 Q214 27 219 17 Q231 12 235 28 Q243 14 253 21 Q255 34 239 37 Q254 42 247 53 Q235 56 232 42 Q222 55 212 48 Q210 37 229 38 Z" fill="#EFA4A4" />
                <circle cx="233" cy="36" r="5" fill="#F6E5A0" />
              </g>
            )}
          </svg>
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {/* Daily illustration is displayed beside the task list below. */}

      {/* ---------- Add-task card ---------- */}
      <fieldset disabled={dayFinished} className="contents">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Add a task</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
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
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
              aria-label="Priority"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <Button onClick={addTask}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>
      </fieldset>

      {/* ---------- Personal annotation tools ---------- */}
      <fieldset disabled={dayFinished} className="contents">
      <Card className="w-full rounded-2xl border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_3px_12px_rgba(115,82,55,0.04)]">
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <span className="mr-1 text-sm font-medium text-[#765D49]">Customize your list</span>
          <Button type="button" size="icon" variant={drawingTool === "select" ? "secondary" : "ghost"} onClick={() => setDrawingTool("select")} aria-label="Select" title="Select"><MousePointer2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "pen" ? "secondary" : "ghost"} onClick={() => setDrawingTool("pen")} aria-label="Pencil" title="Pencil"><Pencil className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "highlighter" ? "secondary" : "ghost"} onClick={() => setDrawingTool("highlighter")} aria-label="Highlighter" title="Highlighter"><Highlighter className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "eraser" ? "secondary" : "ghost"} onClick={() => setDrawingTool("eraser")} aria-label="Eraser" title="Eraser (removes latest mark)"><Eraser className="h-4 w-4" /></Button>
          <span className="mx-1 h-6 w-px bg-[#E9D9C8]" />
          <div className="flex items-center gap-1.5" aria-label="Pastel colors">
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
          <span className="mx-1 h-6 w-px bg-[#E9D9C8]" />
          <div className="flex items-center gap-1.5" aria-label="Pen size">
            <span className="text-xs text-[#8B7868]">Pen</span>
            {[{label:"Small",value:2.2,dot:4},{label:"Medium",value:3.5,dot:7},{label:"Large",value:6,dot:10}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setPenSize(size.value); setDrawingTool("pen"); }} title={`Pen size: ${size.label}`} aria-label={`Pen size ${size.label}`} className={`grid h-7 w-7 place-items-center rounded-full ${penSize === size.value ? "bg-[#F7E5DF] ring-1 ring-[#C58B7B]" : "hover:bg-[#F7EFE5]"}`}>
                <span className="rounded-full bg-[#765D49]" style={{ width:size.dot, height:size.dot }} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5" aria-label="Highlighter size">
            <span className="text-xs text-[#8B7868]">Highlighter</span>
            {[{label:"Thin",value:12,width:12},{label:"Medium",value:18,width:19},{label:"Thick",value:26,width:26}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setHighlighterSize(size.value); setDrawingTool("highlighter"); }} title={`Highlighter size: ${size.label}`} aria-label={`Highlighter size ${size.label}`} className={`grid h-7 w-8 place-items-center rounded-full ${highlighterSize === size.value ? "bg-[#F7E5DF] ring-1 ring-[#C58B7B]" : "hover:bg-[#F7EFE5]"}`}>
                <span className="h-2 rounded-full bg-[#D99A8F]" style={{ width:size.width }} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5" aria-label="Eraser size">
            <span className="text-xs text-[#8B7868]">Eraser</span>
            {[{label:"Small",value:12},{label:"Medium",value:22},{label:"Large",value:34}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setEraserSize(size.value); setDrawingTool("eraser"); }} title={`Eraser size: ${size.label}`} aria-label={`Eraser size ${size.label}`} className={`rounded-full px-1.5 py-1 text-[10px] ${eraserSize === size.value ? "bg-[#F7E5DF] text-[#765D49] ring-1 ring-[#C58B7B]" : "text-[#8B7868] hover:bg-[#F7EFE5]"}`}>{size.label}</button>
            ))}
          </div>
          <span className="mx-1 h-6 w-px bg-[#E9D9C8]" />
          <Button type="button" size="icon" variant="ghost" onClick={undoAnnotation} disabled={!strokes.length} aria-label="Undo" title="Undo"><Undo2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" onClick={redoAnnotation} disabled={!redoStrokes.length} aria-label="Redo" title="Redo"><Redo2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" onClick={() => { setStrokes([]); setRedoStrokes([]); }} disabled={!strokes.length} aria-label="Clear marks" title="Clear marks"><Trash2 className="h-4 w-4" /></Button>
          <span className="ml-auto text-xs text-[#9A8572]">{drawingTool === "select" ? "Choose a tool to draw on your task list" : drawingTool === "eraser" ? "Tap to erase the latest mark" : "Draw directly over your task list"}</span>
        </CardContent>
      </Card>
      </fieldset>

      {/* ---------- Daily drawing + task list ---------- */}
      <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(260px,0.78fr)_minmax(0,1.22fr)]">
      <Card className="overflow-hidden rounded-[1.75rem] border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_5px_18px_rgba(115,82,55,0.06)]">
        <CardHeader className="pb-2">
          <CardTitle className="text-xl text-[#493326]">Today&apos;s drawing</CardTitle>
          <p className="text-sm text-[#8B7868]">{drawingId === "painter" ? "The little painter · Complete tasks to add color." : "Complete tasks to color the portrait."}</p>
        </CardHeader>
        <CardContent className="px-4 pb-5">
          {portrait}
          <div className="mt-3 rounded-xl bg-[#F7EFE5] px-3 py-2 text-center">
            <p className="text-sm font-medium text-[#765D49]">{dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted)) ? "7" : coloredSectionsCount} of 7 sections colored</p>
            <p className="mt-0.5 text-xs text-[#9A8572]">Your completed tasks bring the portrait to life.</p>
            <div className="mt-3 flex flex-col items-center gap-2">
              {dayFinished ? (
                <div className={`w-full rounded-2xl px-4 py-3 text-center ${finishOutcome === "complete" ? "bg-[#E7F1E5]" : "bg-[#F8E8E2]"}`}>
                  <div className={`mb-1 text-3xl ${finishOutcome === "complete" ? "animate-bounce" : "animate-pulse"}`}>
                    {finishOutcome === "complete" ? "🎉✨🥳" : "🥺💧"}
                  </div>
                  <p className={`text-sm font-semibold ${finishOutcome === "complete" ? "text-[#557A5D]" : "text-[#A66F64]"}`}>
                    {finishOutcome === "complete" ? "Wonderful! You completed your day!" : "Day finalized — not every task was completed."}
                  </p>
                  <p className="mt-1 text-xs text-[#8B7868]">Your day has been saved to your progress history. This list is now read-only.</p>
                  <Button type="button" variant="outline" className="mt-3 rounded-full" onClick={reopenDay}>Reopen day</Button>
                </div>
              ) : showFinishReview ? (
                <div className="w-full rounded-2xl border border-[#E6C6B9] bg-[#FFF5F0] p-3 text-left">
                  <p className="font-semibold text-[#9E6258]">Some tasks are still unfinished.</p>
                  <p className="mt-1 text-xs text-[#8B7868]">Your drawing is not complete yet. These tasks will be saved as unfinished:</p>
                  {tasks.filter((task) => !task.completed).length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#765D49]">
                      {tasks.filter((task) => !task.completed).map((task) => <li key={task.id}>{task.title}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#765D49]">You haven't added any tasks today.</p>
                  )}
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowFinishReview(false)} className="rounded-full border-[#D8B9AC] text-[#765D49]">Go back to my tasks</Button>
                    <Button type="button" onClick={() => finalizeDay("incomplete")} className="rounded-full bg-[#D99A8F] text-white hover:bg-[#C98579]">Finish your day</Button>
                  </div>
                  <p className="mt-2 text-center text-[11px] text-[#9A8572]">Once finalized, your task list will be locked and you won&apos;t be able to make changes.</p>
                </div>
              ) : (
                <>
                  <Button
                    type="button"
                    onClick={finishDay}
                    className="rounded-full bg-[#E7EBDD] px-5 text-[#526448] hover:bg-[#DCE5D3]"
                  >
                    Finish your day
                  </Button>
                  <span className="text-center text-[11px] text-[#9A8572]">
                    Once you finish your day, your task list will be locked and you won&apos;t be able to make changes.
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
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {drawingSections.map((section) => (
              <span key={section.id} className="inline-flex items-center gap-1.5 rounded-full border border-[#E9D9C8] bg-white/70 px-2 py-1 text-[10px] text-[#765D49]">
                <span className="h-2 w-2 rounded-full" style={{backgroundColor: (dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === section.id && task.completed) ? section.color : "#E8DED2"}} />
                {section.label}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ---------- Task list card ---------- */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Your tasks</span>
            <span className="text-sm font-normal text-muted-foreground">
              {completedCount} of {tasks.length} done
            </span>
          </CardTitle>
        </CardHeader>
        <fieldset disabled={dayFinished} className="contents">
        <div className="relative">
        <CardContent>
          {tasks.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              No tasks yet. Add your first task above!
            </p>
          ) : (
            <ul className="space-y-2">
              {sortedTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 rounded-lg border p-3"
                >
                  {/* Complete/uncomplete checkbox */}
                  <Checkbox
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
                        className="flex-1"
                      />
                      <Button size="icon" variant="ghost" onClick={saveEdit} aria-label="Save">
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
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
                        className={
                          "flex-1 " +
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
                          className="h-8 max-w-[130px] rounded-md border border-[#E9D9C8] bg-[#FFFCF6] px-2 text-xs text-[#765D49]"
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
                        <span className="inline-flex h-8 min-w-[110px] items-center justify-center rounded-full border border-[#E9D9C8] bg-[#F7EFE5] px-3 text-xs font-medium text-[#9A765C]">Reward</span>
                      )}
                      <Badge variant={priorityBadge[task.priority].variant}>
                        {priorityBadge[task.priority].label}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEdit(task)}
                        aria-label="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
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
            <span className="absolute right-3 top-3 rounded-full bg-[#F7EFE5]/95 px-3 py-1 text-xs font-semibold text-[#765D49] shadow-sm">Read-only · Day finalized</span>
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
