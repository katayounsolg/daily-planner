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
  const common = "mx-auto block h-[142px] w-full max-w-[250px] sm:h-[154px]";
  if (kind === "tasks") {
    return (
      <svg viewBox="0 0 260 160" className={common} role="img" aria-label="Watercolor-style planner notebook and pencil">
        <defs>
          <linearGradient id="paperTask" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFFDF5"/><stop offset="1" stopColor="#F4E4D0"/></linearGradient>
          <linearGradient id="pencilTask" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F8C58F"/><stop offset="1" stopColor="#D98D57"/></linearGradient>
          <filter id="softTask"><feGaussianBlur stdDeviation="3"/></filter>
        </defs>
        <ellipse cx="130" cy="139" rx="100" ry="12" fill="#EBD9C5" opacity=".48" filter="url(#softTask)"/>
        <path d="M27 130c-10-12-5-25 7-30 4-17 20-20 30-10 12-10 27-3 27 11 14 8 11 24-2 29Z" fill="#B7C98C" opacity=".72"/>
        <path d="M44 124c-2-19-10-29-20-38M54 126c5-18 15-27 28-32M41 113c-10-4-17-10-20-18M61 111c9-7 16-10 24-11" fill="none" stroke="#718B54" strokeWidth="2" strokeLinecap="round"/>
        <path d="M72 45q0-12 11-12t11 12M101 43q0-12 11-12t11 12M130 42q0-12 11-12t11 12M159 43q0-12 11-12t11 12" fill="none" stroke="#B77D54" strokeWidth="4" strokeLinecap="round"/>
        <path d="M65 47q0-7 7-7h112q8 0 8 8v77q0 8-8 8H73q-8 0-8-8Z" fill="#D6B08D" opacity=".25"/>
        <path d="M61 42q0-7 8-7h112q8 0 8 8v79q0 8-8 8H69q-8 0-8-8Z" fill="url(#paperTask)" stroke="#B98663" strokeWidth="2.4"/>
        <path d="M79 65l5 5 9-11M79 88l5 5 9-11M79 111l5 5 9-11" fill="none" stroke="#87A36A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M104 64h59M104 87h59M104 110h46" stroke="#D8B99D" strokeWidth="3" strokeLinecap="round" opacity=".8"/>
        <path d="M190 125l28-65q3-7 9-4t3 10l-28 65-13 9Z" fill="url(#pencilTask)" stroke="#A96D49" strokeWidth="1.8"/>
        <path d="M218 60l5-11q2-5 7-2 5 2 2 8l-5 10Z" fill="#D98C83" stroke="#A96D49" strokeWidth="1.5"/>
        <path d="M190 125l-1 15 13-9Z" fill="#D7B99A" stroke="#A96D49" strokeWidth="1.4"/>
        <path d="M224 24l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#E7A58D" opacity=".8"/>
        <circle cx="45" cy="47" r="3" fill="#E7B58E" opacity=".65"/>
      </svg>
    );
  }
  if (kind === "events") {
    return (
      <svg viewBox="0 0 260 160" className={common} role="img" aria-label="Watercolor-style desk calendar with leaves">
        <defs>
          <linearGradient id="calendarPaper" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFFDF7"/><stop offset="1" stopColor="#EAF0DC"/></linearGradient>
          <linearGradient id="calendarSide" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#B6C58E"/><stop offset="1" stopColor="#81975D"/></linearGradient>
          <filter id="softCalendar"><feGaussianBlur stdDeviation="3"/></filter>
        </defs>
        <ellipse cx="130" cy="139" rx="104" ry="12" fill="#DDE5CE" opacity=".7" filter="url(#softCalendar)"/>
        <path d="M34 128c-10-8-6-21 4-25 2-14 17-18 27-8 11-8 23 0 21 12 10 10 2 22-10 23Z" fill="#AFC58B" opacity=".7"/>
        <path d="M49 126c0-18-8-31-18-40M52 119c7-15 17-22 29-25M43 108c-9-3-14-8-17-15M62 105c8-6 14-8 22-8" fill="none" stroke="#78945C" strokeWidth="2" strokeLinecap="round"/>
        <path d="M178 127c7-16 20-25 35-27 12 10 10 22-2 28Z" fill="#B6C98F" opacity=".72"/>
        <path d="M192 125c4-15 13-25 26-31M200 119c9-5 17-6 25-4" fill="none" stroke="#7D985E" strokeWidth="2" strokeLinecap="round"/>
        <path d="M86 46l18-9 95 8-19 10Z" fill="#B8C58F" opacity=".45"/>
        <path d="M179 51l20-8v81l-20 8Z" fill="url(#calendarSide)" stroke="#82975F" strokeWidth="1.8"/>
        <path d="M65 51q0-7 8-7h105q8 0 8 8v70q0 8-8 8H73q-8 0-8-8Z" fill="url(#calendarPaper)" stroke="#82945F" strokeWidth="2.2"/>
        <path d="M83 47q0-13 8-13t8 13M119 47q0-13 8-13t8 13M155 47q0-13 8-13t8 13" fill="none" stroke="#899B68" strokeWidth="4" strokeLinecap="round"/>
        <path d="M66 62h113" stroke="#B6C38D" strokeWidth="2"/>
        {[0,1,2,3].map((col) =>
          [0,1,2].map((row) => (
            <rect
              key={`${col}-${row}`}
              x={80 + col * 24}
              y={72 + row * 16}
              width="13"
              height="11"
              rx="2"
              fill={col === 2 && row === 1 ? "#E9B3A7" : "#E5EBD7"}
              stroke={col === 2 && row === 1 ? "#D58E83" : "#B9C69B"}
              strokeWidth="1.1"
            />
          ))
        )}
        <path d="M135 87c-3-5-10-2-7 4l7 7 7-7c3-6-4-9-7-4Z" fill="#D98F85" opacity=".9"/>
        <path d="M222 32l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#E9B77E" opacity=".75"/>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 260 160" className={common} role="img" aria-label="Watercolor-style mountain peaks with a small flag">
      <defs>
        <linearGradient id="mountainFront" x1="0" y1="0" x2="0.8" y2="1"><stop stopColor="#F6E2C8"/><stop offset="1" stopColor="#D7AE83"/></linearGradient>
        <linearGradient id="mountainBack" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F8EBD9"/><stop offset="1" stopColor="#D8C1A5"/></linearGradient>
        <filter id="softMountain"><feGaussianBlur stdDeviation="3"/></filter>
      </defs>
      <ellipse cx="130" cy="139" rx="108" ry="12" fill="#F2E0C8" opacity=".75" filter="url(#softMountain)"/>
      <path d="M25 130c-8-10-4-22 7-25 4-13 18-16 27-7 11-7 23 0 22 12 8 9 2 19-9 20Z" fill="#B5C68B" opacity=".78"/>
      <path d="M39 128c0-16-6-26-15-34M49 124c4-14 12-22 23-26M36 111c-7-3-11-7-14-13M58 108c7-5 12-7 18-7" fill="none" stroke="#7C965C" strokeWidth="2" strokeLinecap="round"/>
      <path d="M235 130c8-10 4-22-7-25-4-13-18-16-27-7-11-7-23 0-22 12-8 9-2 19 9 20Z" fill="#B5C68B" opacity=".78"/>
      <path d="M221 128c0-16 6-26 15-34M211 124c-4-14-12-22-23-26M224 111c7-3 11-7 14-13M202 108c-7-5-12-7-18-7" fill="none" stroke="#7C965C" strokeWidth="2" strokeLinecap="round"/>
      <path d="M61 128l57-76 40 48 24-31 50 59Z" fill="url(#mountainBack)" stroke="#B88E69" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M102 128l48-72 54 72Z" fill="url(#mountainFront)" stroke="#B88E69" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M130 83l20-27 16 22-12-5-7 7-6-7Z" fill="#FFF8EC" opacity=".95"/>
      <path d="M166 99l-16-16-12 18 13-4 8 8Z" fill="#FFF8EC" opacity=".9"/>
      <path d="M118 128l24-34 15 34Z" fill="#C99D73" opacity=".55"/>
      <path d="M154 128l16-30 26 30Z" fill="#E6C7A4" opacity=".72"/>
      <path d="M151 55V24" stroke="#9D704F" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M152 25q20-7 34 3l-13 9q-10-4-21 1Z" fill="#D98777" stroke="#B96F61" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="M227 47l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#E7B47B" opacity=".7"/>
    </svg>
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
