"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Crown, Download, LockKeyhole, Palette, Printer, Target, type LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { STORAGE_KEYS, todayKey } from "@/lib/app-data";
import { usePlannerStore } from "@/lib/planner-store";
import { dateKeyPattern, galleryDate } from "@/components/account/gallery-data";
import { CharacterDrawing, drawingProgress, drawings } from "@/components/drawings/character-drawing";
import { buildStatistics, duration, periodDays, shortDate, type DayStat, type DayStatus, type Period } from "./statistics-data";
import { useBilling } from "@/components/billing/use-billing";
import { downloadStatistics, printStatistics } from "./statistics-report";
import { toast } from "sonner";

const panel = "min-w-0 rounded-[1.65rem] border border-[#E9D9C8] bg-[#FFFCF6] text-[#493326] shadow-[0_5px_18px_rgba(115,82,55,0.06)]";
const statusLabel: Record<DayStatus, string> = { complete: "Completed", incomplete: "Finished incomplete", draft: "Not finalized", none: "No plan" };
const statusColor: Record<DayStatus, string> = { complete: "#A5C3A4", incomplete: "#E6B1A5", draft: "#C9B6E0", none: "#E9E0D4" };
const statusStyles: Record<DayStatus, string> = {
  complete: "bg-[#DFECDD] text-[#46664A]",
  incomplete: "bg-[#F7E2DB] text-[#965F53]",
  draft: "bg-[#EEE5F6] text-[#735E86]",
  none: "bg-[#F4EDE2] text-[#806F5F]",
};
const statuses = ["complete", "incomplete", "draft", "none"] as const;

function useStatistics(days: string[]) {
  const store = usePlannerStore();
  const read = useCallback(() => {
    // All values come from the provider for the currently signed-in account.
    const keys = [STORAGE_KEYS.dailyArchives, STORAGE_KEYS.focus, ...store.keys().filter((key) => dateKeyPattern.test(key)).sort()];
    return JSON.stringify(Object.fromEntries(keys.map((key) => [key, store.get(key)])));
  }, [store]);
  const raw = useSyncExternalStore(store.subscribe, read, () => "{}");
  return useMemo(() => buildStatistics(JSON.parse(raw), days), [raw, days]);
}

function Metric({ icon: Icon, label, value, note, tone }: { icon: LucideIcon; label: string; value: string; note: string; tone: string }) {
  return (
    <div className={`min-w-0 rounded-[1.35rem] border border-[#E9D9C8] p-4 text-[#493326] sm:p-5 ${tone}`}>
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-[#765D49]">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/70"><Icon className="h-[18px] w-[18px]" aria-hidden="true"/></span>
        <span>{label}</span>
      </div>
      <p className="text-2xl font-semibold leading-tight tracking-tight tabular-nums sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-[#765D49]">{note}</p>
    </div>
  );
}

function ActivityChart({ data, focus, period }: { data: DayStat[]; focus: boolean; period: Period }) {
  const hasData = data.some((day) => focus ? day.minutes > 0 : day.total > 0);
  const chartData = period === 90 ? Array.from({ length: Math.ceil(data.length / 7) }, (_, i) => {
    const group = data.slice(i * 7, (i + 1) * 7);
    return { date: group[0].date, endDate: group.at(-1)!.date, completed: group.reduce((sum, day) => sum + day.completed, 0), remaining: group.reduce((sum, day) => sum + day.remaining, 0), minutes: group.reduce((sum, day) => sum + day.minutes, 0) };
  }) : data.map((day) => ({ ...day, endDate: day.date }));
  const ticks = period === 7 ? chartData.map((day) => day.date) : chartData.filter((_, i) => i % (period === 90 ? 3 : 7) === 0 || i === chartData.length - 1).map((day) => day.date);
  return (
    <section className={`${panel} p-4 sm:p-6`} aria-label={focus ? "Daily focus time" : "Daily tasks"}>
      <h2 className="text-lg font-semibold">{focus ? "Focus time" : "Task progress"}</h2>
      <p className="mt-1 text-sm text-[#8B7868]">{focus ? "Minutes from completed Pomodoro sessions" : period === 90 ? "Completed and remaining tasks, grouped by seven days" : "Completed and remaining tasks on each day"}</p>
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#765D49]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: focus ? "#BFA6D6" : "#91B897" }}/>{focus ? "Focus minutes" : "Completed"}</span>
        {!focus && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#E7B5AA]"/>Remaining</span>}
      </div>
      {hasData ? (
        <div className="mt-4 h-[230px] min-w-0 sm:h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 3, bottom: 4, left: -18 }} barCategoryGap={period === 7 ? "24%" : "12%"} accessibilityLayer>
              <CartesianGrid vertical={false} stroke="#E9E0D4" strokeDasharray="3 4"/>
              <XAxis dataKey="date" ticks={ticks} tickFormatter={shortDate} tick={{ fontSize: 10, fill: "#806F5F" }} tickLine={false} axisLine={{ stroke: "#DFD2C4" }} minTickGap={8}/>
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#806F5F" }} tickLine={false} axisLine={false}/>
              <Tooltip labelFormatter={(value) => { const point = chartData.find((day) => day.date === value); return point && point.endDate !== point.date ? shortDate(point.date) + " – " + galleryDate(point.endDate) : galleryDate(String(value)); }} contentStyle={{ backgroundColor: "#FFFCF6", border: "1px solid #E9D9C8", borderRadius: 12, color: "#493326", fontSize: 12 }} cursor={{ fill: "#F4EDE2", opacity: .8 }}/>
              {focus ? <Bar dataKey="minutes" fill="#BFA6D6" name="Focus minutes" radius={[4, 4, 0, 0]} maxBarSize={38} isAnimationActive={false}/> : <>
                <Bar dataKey="completed" stackId="tasks" fill="#91B897" name="Completed" maxBarSize={38} isAnimationActive={false}/>
                <Bar dataKey="remaining" stackId="tasks" fill="#E7B5AA" name="Remaining" maxBarSize={38} isAnimationActive={false}/>
              </>}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4 flex h-[230px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#E9D9C8] bg-[#F7EFE5]/45 px-5 text-center sm:h-[260px]">
          {focus ? <Clock3 className="mb-3 h-7 w-7 text-[#A48AB9]"/> : <Target className="mb-3 h-7 w-7 text-[#87A983]"/>}
          <p className="text-sm font-medium">{focus ? "No focus sessions in this period" : "No tasks in this period"}</p>
          <Link href={focus ? "/pomodoro" : "/todo"} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#526448] underline underline-offset-2">{focus ? "Open Pomodoro" : "Open your planner"} <ArrowRight className="h-3 w-3"/></Link>
        </div>
      )}
    </section>
  );
}

function DayOverview({ data, selectedDate, onSelect }: { data: DayStat[]; selectedDate: string | null; onSelect: (date: string) => void }) {
  const counts = data.reduce((acc, day) => { acc[day.status]++; return acc; }, { complete: 0, incomplete: 0, draft: 0, none: 0 });
  return (
    <section className={`${panel} p-4 sm:p-6`}>
      <h2 className="text-lg font-semibold">Your days</h2>
      <p className="mt-1 text-sm text-[#8B7868]">{counts.complete} completed of {counts.complete + counts.incomplete} finalized days</p>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-[#E9E0D4]" aria-label="Day status breakdown" role="img">
        {statuses.filter((status) => counts[status] > 0).map((status) => <span key={status} style={{ width: `${counts[status] / data.length * 100}%`, backgroundColor: statusColor[status] }} title={`${statusLabel[status]}: ${counts[status]}`}/>)}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {statuses.map((status) => <div key={status} className="flex items-center gap-2 text-xs text-[#765D49]"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: statusColor[status] }}/><span>{statusLabel[status]}</span><span className="ml-auto font-semibold tabular-nums">{counts[status]}</span></div>)}
      </div>
      <div className="mt-6 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Daily activity</h3>
        <p className="text-xs text-[#8B7868]">Select a day to see details</p>
      </div>
      <div className={`mt-3 grid gap-2 ${data.length === 7 ? "grid-cols-7" : "grid-cols-5 lg:grid-cols-10"} ${data.length > 30 ? "max-h-[365px] overflow-y-auto p-0.5" : ""}`}>
        {data.map((day) => (
          <button key={day.date} type="button" onClick={() => onSelect(day.date)} aria-pressed={selectedDate === day.date} aria-label={`${galleryDate(day.date)}, ${statusLabel[day.status]}, ${day.completed} of ${day.total} tasks, ${day.minutes} focus minutes`}
            className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-1 py-2 text-center transition hover:border-[#9F8B77] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#849E80] ${selectedDate === day.date ? "border-[#849E80] bg-[#F0F3E9] ring-1 ring-[#849E80]" : "border-[#E9D9C8] bg-[#F7EFE5]/50"}`}>
            <span className="text-[10px] leading-tight text-[#806F5F]">{new Date(day.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" })}</span>
            <span className="text-xs font-semibold tabular-nums sm:text-sm">{Number(day.date.slice(-2))}</span>
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: statusColor[day.status] }} aria-hidden="true"/>
          </button>
        ))}
      </div>
    </section>
  );
}

function DayDetail({ day, today }: { day: DayStat; today: string }) {
  const drawing = day.drawing;
  const progress = drawing ? drawingProgress(drawing.drawingId, drawing.tasks, drawing.taskSections, drawing.status === "draft" ? null : drawing.status) : null;
  return (
    <section className={`${panel} p-4 sm:p-6`} aria-label="Selected day details">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{day.date === today ? "Today" : galleryDate(day.date)}</h2>
          {day.date === today && <p className="mt-1 text-xs text-[#8B7868]">{galleryDate(day.date)}</p>}
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[day.status]}`}>{statusLabel[day.status]}</span>
      </div>
      <div className={`mt-4 grid items-center gap-4 ${drawing ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
        {drawing && progress && <div className="flex flex-col items-center rounded-2xl border border-[#E9D9C8] bg-[#F7EFE5]/60 p-3 text-center">
          <div className="w-full max-w-[150px]"><CharacterDrawing drawingId={drawing.drawingId} isColored={progress.isColored} bonusCount={drawing.bonusCount} sad={drawing.status === "incomplete"}/></div>
          <p className="mt-1 text-sm font-medium">{drawings[drawing.drawingId].title}</p>
          <p className="mt-1 text-xs text-[#8B7868]">{drawing.coloredCount} / 7 sections colored</p>
          <div className="mt-2 grid w-full max-w-[160px] grid-cols-7 gap-1" role="img" aria-label={`${drawing.coloredCount} of 7 sections colored`}>{progress.sections.map((section) => <span key={section.id} className="h-2 rounded-full" style={{ backgroundColor: progress.isColored(section.id) ? section.color : "#E8DED2" }}/>)}</div>
        </div>}
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-sm"><span className="font-medium">Tasks completed</span><span className="font-semibold tabular-nums">{day.completed} / {day.total}</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#E9E0D4]"><div className="h-full rounded-full bg-[#91B897]" style={{ width: `${day.total ? day.completed / day.total * 100 : 0}%` }}/></div>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#E9D9C8] pt-3 text-sm"><span className="text-[#765D49]">Focus time</span><span className="font-semibold tabular-nums">{duration(day.minutes)}</span></div>
          <div className="flex items-center justify-between gap-2 text-sm"><span className="text-[#765D49]">Focus sessions</span><span className="font-semibold tabular-nums">{day.sessions}</span></div>
          {drawing && <Link href="/account" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526448] underline underline-offset-2">View drawing collection <ArrowRight className="h-4 w-4"/></Link>}
          {!drawing && day.date === today && <Link href="/todo" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526448] underline underline-offset-2">Open today's planner <ArrowRight className="h-4 w-4"/></Link>}
        </div>
      </div>
    </section>
  );
}

export function WeeklyProgress() {
  const { active } = useBilling();
  const [periodChoice, setPeriod] = useState<Period>(7);
  const period = periodChoice === 90 && !active ? 30 : periodChoice;
  const [offset, setOffset] = useState(0);
  const [today, setToday] = useState(todayKey);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  useEffect(() => {
    const refresh = () => setToday(todayKey());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  const days = useMemo(() => periodDays(today, period, offset), [today, period, offset]);
  const { timeline, totals, completionRate } = useStatistics(days);
  const lastDay = days[days.length - 1];
  const selected = timeline.find((day) => day.date === selectedDate) ?? timeline.find((day) => day.date === lastDay);
  const dateRange = `${days[0].slice(0, 4) === lastDay.slice(0, 4) ? shortDate(days[0]) : galleryDate(days[0])} – ${galleryDate(lastDay)}`;
  function changePeriod(next: Period) { if (next === 90 && !active) return; setPeriod(next); setOffset(0); setSelectedDate(null); }
  function changeOffset(next: number) { setOffset(Math.max(0, next)); setSelectedDate(null); }
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Statistics</h1>
          <p className="mt-1 text-sm text-muted-foreground">See how your daily efforts add up over time.</p>
        </div>
        <div className="inline-flex rounded-full border border-[#E9D9C8] bg-[#FFFCF6] p-1 text-sm" role="group" aria-label="Statistics period">
          {([7, 30, 90] as const).map((n) => n === 90 && !active ? <Link key={n} href="/pro" className="flex items-center gap-1 rounded-full px-3 py-2 font-medium text-[#765D49] hover:bg-[#F7EFE5]"><LockKeyhole className="h-3 w-3"/>90 days</Link> : <button key={n} type="button" aria-pressed={period === n} onClick={() => changePeriod(n)} className={`rounded-full px-3 py-2 font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#849E80] ${period === n ? "bg-[#E4EBDD] text-[#426046]" : "text-[#765D49] hover:bg-[#F7EFE5]"}`}>Last {n} days</button>)}
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9D9C8] bg-[#FFF9E9] px-4 py-3 text-sm text-[#765D49]">
        <span className="flex items-center gap-2 font-medium"><Crown className="h-4 w-4 text-[#A77D35]"/>{active ? "Pro — Export this period" : "Pro — Extended statistics & reports"}</span>
        {active ? <div className="flex flex-wrap gap-2"><button type="button" onClick={() => downloadStatistics(timeline)} className="inline-flex items-center gap-1.5 rounded-full border border-[#D6C28B] bg-white/70 px-3 py-1.5 hover:bg-[#F7EDCF]"><Download className="h-4 w-4"/> CSV</button><button type="button" onClick={() => { if (!printStatistics(timeline)) toast.error("Allow pop-ups to print your report."); }} className="inline-flex items-center gap-1.5 rounded-full border border-[#D6C28B] bg-white/70 px-3 py-1.5 hover:bg-[#F7EDCF]"><Printer className="h-4 w-4"/> Print / PDF</button></div> : <Link href="/pro" className="inline-flex items-center gap-1.5 font-medium text-[#82672D] underline underline-offset-2">Explore Pro <ArrowRight className="h-4 w-4"/></Link>}
      </div>
      <section className={`${panel} p-4 sm:p-6`} aria-label="Progress summary">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-[#765D49]"><CalendarDays className="h-4 w-4"/>{offset === 0 ? (period === 7 ? "Weekly overview" : period === 30 ? "Monthly overview" : "90-day overview") : "Past period"}</div>
            <p className="mt-1 text-lg font-semibold">{dateRange}</p>
          </div>
          <div className="flex items-center gap-2">
            {offset > 0 && <button type="button" onClick={() => changeOffset(0)} className="rounded-full px-2 py-1 text-xs font-medium text-[#765D49] underline underline-offset-2">Current period</button>}
            <button type="button" onClick={() => changeOffset(offset + 1)} aria-label="Previous period" className="grid h-8 w-8 place-items-center rounded-full border border-[#E9D9C8] text-[#765D49] hover:bg-[#F7EFE5]"><ChevronLeft className="h-4 w-4"/></button>
            <button type="button" onClick={() => changeOffset(offset - 1)} disabled={offset === 0} aria-label="Next period" className="grid h-8 w-8 place-items-center rounded-full border border-[#E9D9C8] text-[#765D49] hover:bg-[#F7EFE5] disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4"/></button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric icon={CheckCircle2} label="Tasks completed" value={String(totals.completed)} note={`of ${totals.tasks} planned tasks`} tone="bg-[#E4EBDD]"/>
          <Metric icon={Target} label="Completion rate" value={completionRate === null ? "—" : `${completionRate}%`} note={completionRate === null ? "No tasks recorded" : `${totals.tasks - totals.completed} tasks remaining`} tone="bg-[#F5E5E4]"/>
          <Metric icon={Palette} label="Fully colored drawings" value={String(totals.coloredDrawings)} note={`of ${totals.drawings} drawings started`} tone="bg-[#F7EDCF]"/>
          <Metric icon={Clock3} label="Focus time" value={duration(totals.minutes)} note={`${totals.sessions} completed ${totals.sessions === 1 ? "session" : "sessions"}`} tone="bg-[#EDE4F4]"/>
        </div>
      </section>
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-2">
        <ActivityChart data={timeline} focus={false} period={period}/>
        <ActivityChart data={timeline} focus period={period}/>
      </div>
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 2xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <DayOverview data={timeline} selectedDate={selected?.date ?? null} onSelect={setSelectedDate}/>
        {selected && <DayDetail day={selected} today={today}/>}
      </div>
    </div>
  );
}
