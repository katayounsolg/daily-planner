import { buildGallery, type GalleryEntry } from "@/components/account/gallery-data";
import { STORAGE_KEYS, toDateKey, type Task, type FocusSession } from "@/lib/app-data";

export type Period = 7 | 30 | 90;
export type DayStatus = "complete" | "incomplete" | "draft" | "none";
export type DayStat = {
  date: string;
  completed: number;
  remaining: number;
  total: number;
  minutes: number;
  sessions: number;
  status: DayStatus;
  drawing: GalleryEntry | null;
};

function read<T>(raw: string | null | undefined, fallback: T): T {
  try { return raw == null ? fallback : JSON.parse(raw) as T; } catch { return fallback; }
}

export function shiftDay(day: string, delta: number): string {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() + delta);
  return toDateKey(date);
}

export function periodDays(today: string, length: Period, offset = 0): string[] {
  const end = shiftDay(today, -length * Math.max(0, offset));
  return Array.from({ length }, (_, i) => shiftDay(end, i - length + 1));
}

function tasksForDay(raw: string | null | undefined): Task[] {
  const list = read<unknown>(raw, []);
  return Array.isArray(list) ? list.filter((t): t is Task => !!t && typeof t.id === "string" && typeof t.title === "string") : [];
}

// The gallery uses finalized snapshots first, falling back to each date's live
// planner. Reusing the same entries keeps artwork and task counts consistent.
export function buildStatistics(values: Record<string, string | null>, days: string[]) {
  const { entries } = buildGallery(values);
  const drawingsByDay = new Map(entries.map((entry) => [entry.date, entry]));
  const focus = read<FocusSession[]>(values[STORAGE_KEYS.focus], []);
  const focusByDay = new Map<string, { minutes: number; sessions: number }>();
  for (const session of Array.isArray(focus) ? focus : []) {
    if (!session || typeof session.date !== "string" || !Number.isFinite(session.minutes) || session.minutes <= 0) continue;
    const prev = focusByDay.get(session.date) ?? { minutes: 0, sessions: 0 };
    focusByDay.set(session.date, { minutes: prev.minutes + session.minutes, sessions: prev.sessions + 1 });
  }
  const timeline: DayStat[] = days.map((date) => {
    const drawing = drawingsByDay.get(date) ?? null;
    const tasks = drawing?.tasks ?? tasksForDay(values[`daily-planner-tasks-${date}`]);
    const completed = tasks.filter((task) => task.completed === true).length;
    const status: DayStatus = drawing?.status ?? (tasks.length ? "draft" : "none");
    const { minutes, sessions } = focusByDay.get(date) ?? { minutes: 0, sessions: 0 };
    return { date, completed, remaining: tasks.length - completed, total: tasks.length, minutes, sessions, status, drawing };
  });
  const totals = timeline.reduce((sum, day) => {
    sum.completed += day.completed;
    sum.tasks += day.total;
    sum.minutes += day.minutes;
    sum.sessions += day.sessions;
    if (day.drawing) {
      sum.drawings++;
      if (day.drawing.coloredCount === 7) sum.coloredDrawings++;
    }
    sum.status[day.status]++;
    if (day.status !== "none" || day.minutes > 0) sum.activeDays++;
    return sum;
  }, {
    completed: 0, tasks: 0, minutes: 0, sessions: 0, drawings: 0, coloredDrawings: 0, activeDays: 0,
    status: { complete: 0, incomplete: 0, draft: 0, none: 0 } as Record<DayStatus, number>,
  });
  return { timeline, totals, completionRate: totals.tasks ? Math.round(totals.completed / totals.tasks * 100) : null };
}

export function duration(minutes: number) {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return hours ? `${hours}h${rest ? ` ${rest}m` : ""}` : `${rest}m`;
}

export function shortDate(day: string) {
  return new Date(day + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
