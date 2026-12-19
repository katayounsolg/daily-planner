"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  CheckCircle2, Circle, Timer, Target, PartyPopper,
  ClipboardList, CalendarDays, Mountain, Plus,
  type LucideIcon,
} from "lucide-react";
import {
  type Task, type Goal, type FocusSession, type CalendarEvent,
  STORAGE_KEYS, todayKey,
} from "@/lib/app-data";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function StatCard({
  label, value, icon: Icon, tone,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone: "sage" | "rose" | "blue" | "amber";
}) {
  const tones = {
    sage: { icon: "bg-[#E7ECD7] text-[#477A35]", wave: "bg-[#E1E9D1]" },
    rose: { icon: "bg-[#FBE1DE] text-[#D94B50]", wave: "bg-[#F9DEDA]" },
    blue: { icon: "bg-[#E1EAF0] text-[#397A9C]", wave: "bg-[#DDE7EE]" },
    amber: { icon: "bg-[#FCEBCB] text-[#D88916]", wave: "bg-[#FBE8C3]" },
  };
  return (
    <Card className="relative isolate overflow-hidden rounded-[1.65rem] border-[#EEDFD0] bg-[#FFFCF7]/90 shadow-[0_5px_18px_rgba(115,82,55,0.08)]">
      <div className={cn("pointer-events-none absolute -bottom-9 -right-5 h-20 w-32 -skew-x-12 rounded-[55%] opacity-80", tones[tone].wave)} />
      <div className="relative flex min-h-[116px] items-center gap-4 px-5 py-5 sm:px-6">
        <div className={cn("grid h-[66px] w-[66px] shrink-0 place-items-center rounded-[1.25rem]", tones[tone].icon)}>
          <Icon className="h-8 w-8" strokeWidth={2} />
        </div>
        <div className="min-w-0">
          <div className="text-3xl font-semibold tracking-tight text-[#3F2B1F]">{value}</div>
          <div className="mt-1 text-sm leading-5 text-[#79685B]">{label}</div>
        </div>
      </div>
    </Card>
  );
}

function EmptyIllustration({ kind }: { kind: "tasks" | "events" | "goals" }) {
  if (kind === "tasks") {
    return (
      <div className="relative mx-auto grid h-24 w-48 place-items-center">
        <div className="absolute bottom-1 h-10 w-44 rounded-[50%] bg-[#F8E9DB]/70" />
        <ClipboardList className="relative h-[72px] w-[72px] text-[#C58C69]" strokeWidth={1.35} />
        <span className="absolute bottom-3 right-10 h-10 w-2 rotate-[28deg] rounded-full border border-[#C58C69] bg-[#F2CBAE]" />
        <span className="absolute right-7 top-2 text-xl text-[#E8A18D]">✦</span>
      </div>
    );
  }
  if (kind === "events") {
    return (
      <div className="relative mx-auto grid h-24 w-48 place-items-center">
        <div className="absolute bottom-1 h-10 w-44 rounded-[50%] bg-[#E9EEDC]/80" />
        <CalendarDays className="relative h-[72px] w-[72px] text-[#9A9B69]" strokeWidth={1.35} />
        <span className="absolute right-8 top-2 text-xl text-[#E8B77A]">✦</span>
      </div>
    );
  }
  return (
    <div className="relative mx-auto grid h-24 w-48 place-items-center">
      <div className="absolute bottom-1 h-10 w-44 rounded-[50%] bg-[#FBEBD6]/80" />
      <Mountain className="relative h-[76px] w-[110px] text-[#B88967]" strokeWidth={1.25} />
      <span className="absolute right-10 top-1 text-lg text-[#E7A36F]">⚑</span>
    </div>
  );
}

function Panel({
  title, kind, children, action, actionTone = "rose", trailing,
}: {
  title: string;
  kind: "tasks" | "events" | "goals";
  children: ReactNode;
  action: { label: string; href: string };
  actionTone?: "rose" | "sage" | "amber";
  trailing?: React.ReactNode;
}) {
  const headingIcon = {
    tasks: ClipboardList,
    events: CalendarDays,
    goals: Mountain,
  }[kind];
  const HeadingIcon = headingIcon;
  const buttonTones = {
    rose: "bg-[#F9DCD8] text-[#A94B49] hover:bg-[#F4D0CC]",
    sage: "bg-[#E7EBD4] text-[#4D6338] hover:bg-[#DDE5C5]",
    amber: "bg-[#FBE7C1] text-[#80531E] hover:bg-[#F6DDAE]",
  };
  return (
    <Card className="flex min-h-[330px] flex-col rounded-[1.8rem] border-[#EEDFD0] bg-[#FFFCF7]/85 p-5 shadow-[0_5px_18px_rgba(115,82,55,0.07)] sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={cn("grid h-10 w-10 place-items-center rounded-xl", kind === "tasks" ? "bg-[#FBE2DF] text-[#D95B55]" : kind === "events" ? "bg-[#E8EDD9] text-[#6D8C45]" : "bg-[#FCEBD4] text-[#B87842]")}>
            <HeadingIcon className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <h2 className="text-lg font-semibold tracking-tight text-[#493326]">{title}</h2>
        </div>
        {trailing}
      </div>
      <div className="flex flex-1 flex-col items-center justify-center pt-2 text-center">
        <EmptyIllustration kind={kind} />
        <div className="mt-1 min-h-6 text-sm text-[#79685B]">{children}</div>
        <Link
          href={action.href}
          className={cn("mt-4 inline-flex min-w-[180px] items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-colors", buttonTones[actionTone])}
        >
          {kind === "tasks" && <Plus className="h-4 w-4" />}
          {action.label}
        </Link>
      </div>
    </Card>
  );
}

export function Dashboard() {
  const { value: tasks } = useLocalStorage<Task[]>(STORAGE_KEYS.tasks, []);
  const { value: goals } = useLocalStorage<Goal[]>(STORAGE_KEYS.goals, []);
  const { value: focusSessions } = useLocalStorage<FocusSession[]>(STORAGE_KEYS.focus, []);
  const { value: events } = useLocalStorage<CalendarEvent[]>(STORAGE_KEYS.events, []);

  const today = todayKey();
  const completed = tasks.filter((t) => t.completed).length;
  const remaining = tasks.filter((t) => !t.completed).length;
  const focusMinutes = focusSessions
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + s.minutes, 0);
  const goalsReached = goals.filter((g) => g.done).length;
  const allTasksDone = tasks.length > 0 && remaining === 0;
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const topTasks = tasks.filter((t) => !t.completed)
    .sort((a, b) => rank[a.priority] - rank[b.priority]).slice(0, 5);
  const todaysEvents = events.filter((e) => e.date === today)
    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));

  return (
    <div className="space-y-6">
      {allTasksDone && (
        <div className="flex items-center gap-3 rounded-2xl bg-[#E8EEDC] p-4 text-[#527343] ring-1 ring-[#D8E4C9]">
          <PartyPopper className="h-6 w-6" />
          <span className="font-medium">You completed all your tasks. Great work today!</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard label="Tasks completed" value={completed} icon={CheckCircle2} tone="sage" />
        <StatCard label="Tasks remaining" value={remaining} icon={Circle} tone="rose" />
        <StatCard label="Focus minutes today" value={focusMinutes} icon={Timer} tone="blue" />
        <StatCard label="Goals reached" value={goalsReached} icon={Target} tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Top tasks" kind="tasks" action={{ label: "Add a task", href: "/todo" }}>
          {topTasks.length === 0 ? (
            <>Nothing pending.</>
          ) : (
            <ul className="w-full space-y-2 text-left">
              {topTasks.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{task.title}</span>
                  <Badge variant={task.priority === "high" ? "destructive" : task.priority === "medium" ? "default" : "secondary"}>{task.priority}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Today’s events" kind="events" action={{ label: "Open calendar", href: "/calendar" }} actionTone="sage">
          {todaysEvents.length === 0 ? (
            <>No events today.</>
          ) : (
            <ul className="w-full space-y-2 text-left">
              {todaysEvents.map((event) => (
                <li key={event.id} className="flex items-center gap-2 text-sm">
                  {event.time && <span className="shrink-0 font-mono text-xs text-muted-foreground">{event.time}{event.endTime ? `–${event.endTime}` : ""}</span>}
                  <span className="truncate">{event.title}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Goals"
          kind="goals"
          action={{ label: "Set a goal", href: "/goals" }}
          actionTone="amber"
          trailing={<span className="text-sm text-[#9A806B]">{goalsReached} of {goals.length}</span>}
        >
          {goals.length === 0 ? (
            <>No goals yet.</>
          ) : (
            <ul className="w-full space-y-2 text-left">
              {goals.slice(0, 5).map((goal) => (
                <li key={goal.id} className="flex items-center gap-2 text-sm">
                  {goal.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6D9655]" /> : <Circle className="h-4 w-4 shrink-0 text-[#B9A99A]" />}
                  <span className={cn("truncate", goal.done && "text-muted-foreground line-through")}>{goal.text}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
