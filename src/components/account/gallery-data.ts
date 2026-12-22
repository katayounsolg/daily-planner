import { drawingProgress, drawings, isDrawingId, type DrawingId, type IllustrationArchive } from "@/components/drawings/character-drawing";
import { STORAGE_KEYS, type Task } from "@/lib/app-data";

export type GalleryStatus = "complete" | "incomplete" | "draft";
export type GalleryEntry = {
  date: string;
  drawingId: DrawingId;
  tasks: Task[];
  taskSections: Record<string, string>;
  status: GalleryStatus;
  coloredCount: number;
  completedCount: number;
  bonusCount: number;
};

export const dateKeyPattern = /^daily-planner-(?:tasks|task-sections|day-finished|drawing-choice)-(\d{4}-\d{2}-\d{2})$/;
const validDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(new Date(date + "T00:00:00").valueOf());

function read<T>(raw: string | null | undefined, fallback: T): T {
  try { return raw == null ? fallback : JSON.parse(raw) as T; } catch { return fallback; }
}
function taskList(value: unknown): Task[] {
  return Array.isArray(value) ? value.filter((t): t is Task => !!t && typeof t.id === "string" && typeof t.title === "string") : [];
}
function sectionLinks(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === "string"));
}

export function buildGallery(values: Record<string, string | null>) {
  const saved = read<IllustrationArchive[]>(values[STORAGE_KEYS.dailyArchives], []);
  const archives = new Map<string, IllustrationArchive>();
  for (const archive of Array.isArray(saved) ? saved : []) {
    if (archive && typeof archive.date === "string" && validDate(archive.date) && (archive.status === "complete" || archive.status === "incomplete")) archives.set(archive.date, archive);
  }
  const dates = new Set(archives.keys());
  for (const key of Object.keys(values)) {
    const date = key.match(dateKeyPattern)?.[1];
    if (date && validDate(date)) dates.add(date);
  }
  const entries: GalleryEntry[] = [];
  let completedTasks = 0;
  let finishedDays = 0;
  let perfectDays = 0;
  for (const date of [...dates].sort().reverse()) {
    const archive = archives.get(date);
    const tasks = taskList(archive ? archive.tasks : read(values[`daily-planner-tasks-${date}`], []));
    completedTasks += tasks.filter((task) => task.completed).length;
    const finished = !!archive || read<boolean>(values[`daily-planner-day-finished-${date}`], false) === true;
    const choice = read<unknown>(values[`daily-planner-drawing-choice-${date}`], null);
    // Finalized days use the snapshot; legacy archives came from the old man.
    const id = archive ? (isDrawingId(archive.drawingId) ? archive.drawingId : "old-man") : (isDrawingId(choice) ? choice : finished ? "old-man" : null);
    if (!id) continue;
    const taskSections = sectionLinks(archive ? archive.taskSections : read(values[`daily-planner-task-sections-${date}`], {}));
    const progress = drawingProgress(id, tasks, taskSections);
    const status: GalleryStatus = archive?.status ?? (finished ? (progress.allTasksCompleted ? "complete" : "incomplete") : "draft");
    const finalProgress = drawingProgress(id, tasks, taskSections, status === "draft" ? null : status);
    if (finished) finishedDays++;
    if (status === "complete") perfectDays++;
    entries.push({ date, drawingId: id, tasks, taskSections, status, coloredCount: finalProgress.coloredSectionsCount, completedCount: progress.completedCount, bonusCount: progress.bonusCompletedCount });
  }
  return { entries, completedTasks, finishedDays, perfectDays };
}

export function galleryDate(date: string) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function sectionTitle(entry: GalleryEntry, taskId: string) {
  return drawings[entry.drawingId].sections.find((s) => s.id === entry.taskSections[taskId])?.label;
}
