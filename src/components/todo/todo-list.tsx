// The To-Do List feature: add, edit, complete, and delete tasks.
// Tasks are saved in the browser via our useLocalStorage hook.
"use client";

import { useEffect, useState } from "react";
import { Pencil, Trash2, Check, X, Plus, Palette, Highlighter, Eraser, MousePointer2, Undo2, Redo2 } from "lucide-react";
import { toast } from "sonner";
import {
  type Task,
  type Priority,
  STORAGE_KEYS,
  newId,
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


export function TodoList() {
  // The saved list of tasks (persists in localStorage).
  const { value: tasks, setValue: setTasks } = useLocalStorage<Task[]>(
    STORAGE_KEYS.tasks,
    [],
  );

  // Form state for adding a new task.
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");

  // State for editing an existing task (which one, and the edited text).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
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
    if (drawingTool === "select") return;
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
    if (!activeStroke || drawingTool === "select") return;
    const point = annotationPoint(event);
    setActiveStroke((current) => current ? { ...current, path: `${current.path} L ${point.x} ${point.y}` } : null);
  }

  function finishAnnotation() {
    if (!activeStroke) return;
    setStrokes((current) => [...current, activeStroke]);
    setRedoStrokes([]);
    setActiveStroke(null);
  }

  function undoAnnotation() {
    setStrokes((current) => {
      if (!current.length) return current;
      setRedoStrokes((redo) => [...redo, current[current.length - 1]]);
      return current.slice(0, -1);
    });
  }

  function redoAnnotation() {
    setRedoStrokes((current) => {
      if (!current.length) return current;
      setStrokes((existing) => [...existing, current[current.length - 1]]);
      return current.slice(0, -1);
    });
  }


  // ---------- Actions ----------

  function addTask() {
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
    setTasks(tasks.filter((t) => t.id !== id));
    toast("Task deleted");
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setEditText(task.title);
  }

  function saveEdit() {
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

  // Sort: unfinished first, then by priority, then newest first.
  const sortedTasks = [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.priority !== b.priority)
      return priorityRank[a.priority] - priorityRank[b.priority];
    return b.createdAt.localeCompare(a.createdAt);
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* ---------- Daily drawing area (artwork will be added later) ---------- */}
      <Card className="overflow-hidden rounded-[1.75rem] border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_5px_18px_rgba(115,82,55,0.06)]">
        <CardContent className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl text-[#493326]">Today&apos;s Canvas</CardTitle>
              <p className="mt-1 text-sm text-[#8B7868]">
                Complete your tasks and bring today&apos;s drawing to life.
              </p>
            </div>
            <span className="rounded-full border border-[#EADCCB] bg-[#F7EFE5] px-3 py-1.5 text-xs font-medium text-[#947B67]">
              Artwork coming soon
            </span>
          </div>
          <div className="mt-5 flex min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCCAB7] bg-[#FBF6ED] px-5 py-7 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#F4E5D9] text-[#B77D61]">
              <Palette className="h-6 w-6" strokeWidth={1.7} />
            </span>
            <p className="mt-3 font-medium text-[#654B39]">Your daily illustration will appear here</p>
            <p className="mt-1 max-w-md text-sm leading-6 text-[#988575]">
              We&apos;ll add your original coloring artwork here and connect its sections to your tasks.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* ---------- Add-task card ---------- */}
      <Card className="mx-auto w-full max-w-2xl">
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

      {/* ---------- Personal annotation tools ---------- */}
      <Card className="mx-auto w-full max-w-2xl rounded-2xl border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_3px_12px_rgba(115,82,55,0.04)]">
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

      {/* ---------- Task list card ---------- */}
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Your tasks</span>
            <span className="text-sm font-normal text-muted-foreground">
              {completedCount} of {tasks.length} done
            </span>
          </CardTitle>
        </CardHeader>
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
          className={`absolute inset-0 z-10 h-full w-full ${drawingTool === "select" ? "pointer-events-none" : "cursor-crosshair touch-none"}`}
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
        </div>
      </Card>
    </div>
  );
}
