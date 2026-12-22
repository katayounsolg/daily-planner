"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Cloud, Crown, Image as ImageIcon, LockKeyhole, LogOut, Mail, Palette, Pencil, Printer, Sparkles, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/components/auth/auth-gate";
import { useBilling } from "@/components/billing/use-billing";
import { printDailyPlan } from "@/components/reports/daily-plan-report";
import { toast } from "sonner";
import { CharacterDrawing, drawingProgress, drawings } from "@/components/drawings/character-drawing";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { STORAGE_KEYS, todayKey } from "@/lib/app-data";
import { usePlannerStore } from "@/lib/planner-store";
import { buildGallery, dateKeyPattern, galleryDate, sectionTitle, type GalleryEntry } from "./gallery-data";

const panel = "rounded-[1.65rem] border border-[#E9D9C8] bg-[#FFFCF6] text-[#493326] shadow-[0_5px_18px_rgba(115,82,55,0.06)]";
const statusText = { complete: "Completed", incomplete: "Day finished", draft: "In progress" } as const;
const statusStyle = { complete: "bg-[#DFECDD] text-[#46664A]", incomplete: "bg-[#F7E2DB] text-[#965F53]", draft: "bg-[#EEE5F6] text-[#735E86]" } as const;
const filterOptions = [
  { id: "all", text: "All drawings" },
  { id: "finished", text: "Finished days" },
  { id: "draft", text: "In progress" },
] as const;
type GalleryFilter = typeof filterOptions[number]["id"];

function useGallery() {
  const store = usePlannerStore();
  const read = useCallback(() => {
    const keys = [STORAGE_KEYS.dailyArchives, ...store.keys().filter((key) => dateKeyPattern.test(key)).sort()];
    return JSON.stringify(Object.fromEntries(keys.map((key) => [key, store.get(key)])));
  }, [store]);
  const raw = useSyncExternalStore(store.subscribe, read, () => "{}");
  return useMemo(() => buildGallery(JSON.parse(raw)), [raw]);
}

function Art({ entry }: { entry: GalleryEntry }) {
  const progress = drawingProgress(entry.drawingId, entry.tasks, entry.taskSections, entry.status === "draft" ? null : entry.status);
  return <CharacterDrawing drawingId={entry.drawingId} isColored={progress.isColored} bonusCount={entry.bonusCount} sad={entry.status === "incomplete"} />;
}

function ColorProgress({ entry }: { entry: GalleryEntry }) {
  const progress = drawingProgress(entry.drawingId, entry.tasks, entry.taskSections, entry.status === "draft" ? null : entry.status);
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-xs text-[#765D49]">
        <span>{entry.coloredCount} / 7 sections colored</span>
        <span>{entry.completedCount} / {entry.tasks.length} tasks</span>
      </div>
      <div className="grid grid-cols-7 gap-1" role="img" aria-label={`${entry.coloredCount} of 7 sections colored`}>
        {progress.sections.map((section) => <span key={section.id} className="h-2 rounded-full border border-[#493326]/5" style={{ backgroundColor: progress.isColored(section.id) ? section.color : "#E8DED2" }} />)}
      </div>
    </div>
  );
}

function GalleryCard({ entry, today, onOpen }: { entry: GalleryEntry; today: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group flex min-w-0 flex-col overflow-hidden rounded-[1.35rem] border border-[#E9D9C8] bg-[#FFFDF8] p-3 text-left transition hover:-translate-y-0.5 hover:border-[#B9A18B] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#849E80] sm:p-4" aria-label={`View ${drawings[entry.drawingId].title}, ${galleryDate(entry.date)}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium text-[#8B7868]">{entry.date === today ? "Today" : galleryDate(entry.date)}</span>
        <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${statusStyle[entry.status]}`}>{statusText[entry.status]}</span>
      </div>
      <div className="my-3 flex w-full flex-1 items-center justify-center rounded-xl bg-[#F7EFE5]/65 px-3 py-4">
        <div className="w-full max-w-[174px]"><Art entry={entry} /></div>
      </div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-semibold leading-tight text-[#493326]">{drawings[entry.drawingId].title}</h3>
        <ArrowRight className="h-4 w-4 shrink-0 text-[#9A8572] transition-transform group-hover:translate-x-0.5" aria-hidden="true"/>
      </div>
      <ColorProgress entry={entry}/>
    </button>
  );
}

function DrawingDetail({ entry, today, proActive, onClose }: { entry: GalleryEntry; today: string; proActive: boolean; onClose: () => void }) {
  const artRef = useRef<HTMLDivElement>(null);
  function exportDay() {
    if (!proActive) return;
    const ok = printDailyPlan({ date: entry.date, drawingTitle: drawings[entry.drawingId].title, tasks: entry.tasks, taskSections: entry.taskSections, sectionLabels: Object.fromEntries(drawings[entry.drawingId].sections.map((s) => [s.id,s.label])), status: entry.status, coloredCount: entry.coloredCount, bonusCount: entry.bonusCount }, artRef.current?.querySelector("svg") ?? null);
    if (!ok) toast.error("Allow pop-ups to save this day as PDF.");
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return (
    <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="gallery-detail-title" className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-[1.65rem] border border-[#E9D9C8] bg-[#FFFCF6] p-0 text-[#493326] shadow-2xl backdrop:bg-[#31251E]/45 backdrop:backdrop-blur-sm">
      <div className="p-5 sm:p-7">
        <header className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#8B7868]">{galleryDate(entry.date)}</p>
            <h2 id="gallery-detail-title" className="mt-1 text-2xl font-semibold">{drawings[entry.drawingId].title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close drawing" className="rounded-full border border-[#E9D9C8] p-2 text-[#765D49] hover:bg-[#F7EFE5]"><X className="h-5 w-5"/></button>
        </header>
        <div className="grid items-start gap-5 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="rounded-2xl bg-[#F7EFE5]/70 p-4">
            <div ref={artRef}><Art entry={entry}/></div>
            <ColorProgress entry={entry}/>
            <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusStyle[entry.status]}`}>{statusText[entry.status]}</span>
            {entry.bonusCount > 0 && <p className="mt-2 text-xs text-[#765D49]">{Math.min(3, entry.bonusCount)} of 3 bonus details unlocked</p>}
          </div>
          <section>
            <h3 className="mb-2 font-semibold">Tasks for this drawing</h3>
            {entry.tasks.length === 0 ? <p className="rounded-xl border border-[#E9D9C8] p-4 text-sm text-[#8B7868]">No tasks recorded for this day.</p> :
              <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {entry.tasks.map((task) => <li key={task.id} className="flex items-start gap-2 rounded-xl border border-[#E9D9C8] bg-white/60 p-3 text-sm">
                  {task.completed ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#658263]" aria-label="Completed"/> : <span aria-label="Not completed" className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-[#BFA99A]"/>}
                  <div className="min-w-0 flex-1"><p className="break-words">{task.title}</p>{sectionTitle(entry, task.id) && <p className="mt-1 text-xs text-[#8B7868]">{sectionTitle(entry, task.id)}</p>}</div>
                </li>)}
              </ul>
            }
            <div className="mt-4">
              {proActive ? <Button type="button" variant="outline" className="rounded-full border-[#D6C28B] bg-[#FFF9E9] text-[#765D49]" onClick={exportDay}><Printer className="h-4 w-4"/> Export day as PDF</Button> : <Link href="/pro" onClick={onClose} className="inline-flex items-center gap-1.5 rounded-full bg-[#F7EDCF] px-3 py-1.5 text-xs font-medium text-[#82672D]"><LockKeyhole className="h-3.5 w-3.5"/> PDF · Pro</Link>}
            </div>
            {entry.status === "draft" && entry.date === today && <Link href="/todo" onClick={onClose} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#E4EBDD] px-4 py-2 text-sm font-medium text-[#526448] hover:bg-[#DCE5D3]">Continue today's drawing <ArrowRight className="h-4 w-4"/></Link>}
          </section>
        </div>
      </div>
    </dialog>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Palette; label: string; value: number; tone: string }) {
  return <div className={`flex min-w-0 items-center gap-3 rounded-2xl border border-[#E9D9C8] p-4 ${tone}`}>
    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/65 text-[#765D49]"><Icon className="h-5 w-5"/></div>
    <div className="min-w-0"><p className="text-2xl font-semibold tabular-nums text-[#493326]">{value}</p><p className="text-xs font-medium text-[#765D49]">{label}</p></div>
  </div>;
}

export function AccountDashboard() {
  const { user, configured, onExit } = useAccount();
  const { data: billing, active: proActive, loading: billingLoading } = useBilling();
  const store = usePlannerStore();
  const syncStatus = useSyncExternalStore(store.subscribe, store.getStatus, () => "local");
  const { value: savedName, setValue: setName } = useLocalStorage<string>(STORAGE_KEYS.userName, "");
  const name = user ? String(savedName || user.user_metadata?.display_name || user.email?.split("@")[0] || "My account") : "Guest";
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [limit, setLimit] = useState(12);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const refresh = () => setToday(todayKey());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const { entries, completedTasks, finishedDays, perfectDays } = useGallery();
  const filtered = entries.filter((entry) => filter === "all" || (filter === "finished" ? entry.status !== "draft" : entry.status === "draft"));
  const selected = entries.find((entry) => entry.date === selectedDate);
  const statusLabel = !user ? "Stored on this browser" : syncStatus === "saved" ? "Cloud saved" : syncStatus === "saving" ? "Saving…" : syncStatus === "conflict" ? "Sync conflict" : "Not synced";

  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    setName(trimmed);
    setEditing(false);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">My Account</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your profile, progress and collection of daily drawings.</p>
      </header>
      <section className={`${panel} p-5 sm:p-7`} aria-labelledby="profile-title">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex min-w-0 items-start gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#E9D7E9] text-2xl font-semibold text-[#765D80] sm:h-20 sm:w-20 sm:text-3xl">
              {user ? Array.from(name.trim())[0]?.toUpperCase() || "?" : <UserRound className="h-8 w-8"/>}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#8B7868]">Your profile</p>
              <h2 id="profile-title" className="mt-1 break-words text-2xl font-semibold">{name}</h2>
              {user?.email && <p className="mt-1 flex min-w-0 items-center gap-2 text-sm text-[#765D49]"><Mail className="h-4 w-4 shrink-0"/><span className="break-all">{user.email}</span></p>}
              {user?.created_at && <p className="mt-2 text-xs text-[#8B7868]">Member since {galleryDate(user.created_at.slice(0, 10))}</p>}
              {!user && <p className="mt-1 max-w-md text-sm text-[#765D49]">Your guest planner is saved locally. Sign in to keep your collection across devices.</p>}
            </div>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${syncStatus === "conflict" || syncStatus === "offline" ? "bg-[#F7E2DB] text-[#965F53]" : "bg-[#E4EBDD] text-[#526448]"}`}><Cloud className="h-4 w-4"/>{statusLabel}</span>
            {user ? <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="rounded-full border-[#E9D9C8] bg-white/60 text-[#765D49] hover:bg-[#F7EFE5]" onClick={() => { setDraftName(name); setEditing(true); }}><Pencil className="h-4 w-4"/> Edit name</Button>
              <Button type="button" variant="outline" className="rounded-full border-[#E9D9C8] bg-white/60 text-[#765D49] hover:bg-[#F7EFE5]" onClick={onExit}><LogOut className="h-4 w-4"/> Sign out</Button>
            </div> : configured && <Button onClick={onExit} className="rounded-full bg-[#D99A8F] text-white hover:bg-[#C98579]">Sign in</Button>}
          </div>
        </div>
        {user && <Link href="/pro" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E9D9C8] bg-[#FFF9E9] px-4 py-3 text-sm text-[#765D49] hover:bg-[#F7EDCF]"><span className="flex items-center gap-2 font-medium"><Crown className="h-4 w-4 text-[#A77D35]"/>{billingLoading && !billing ? "Checking plan…" : proActive ? "Pro membership (test)" : "Free membership"}</span><span className="flex items-center gap-1.5">{proActive ? "Manage subscription" : "Explore Pro"}<ArrowRight className="h-4 w-4"/></span></Link>}
        {editing && user && <form onSubmit={saveName} className="mt-5 flex flex-col gap-2 rounded-xl border border-[#E9D9C8] bg-[#F7EFE5]/60 p-3 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1 text-sm font-medium text-[#765D49]">Display name<Input className="mt-1 bg-white text-[#493326]" autoFocus maxLength={70} value={draftName} onChange={(e) => setDraftName(e.target.value)} required/></label>
          <div className="flex gap-2"><Button type="submit" className="rounded-full bg-[#91AC88] text-[#263D29] hover:bg-[#A9BCA1]">Save name</Button><Button type="button" variant="ghost" className="text-[#765D49]" onClick={() => setEditing(false)}>Cancel</Button></div>
        </form>}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={Palette} label="Drawings saved" value={entries.length} tone="bg-[#F5E5E4]"/>
          <Stat icon={Sparkles} label="Complete days" value={perfectDays} tone="bg-[#F7EDCF]"/>
          <Stat icon={CheckCircle2} label="Tasks completed" value={completedTasks} tone="bg-[#E4EBDD]"/>
          <Stat icon={CalendarDays} label="Days finalized" value={finishedDays} tone="bg-[#EDE4F4]"/>
        </div>
      </section>
      <section className={`${panel} p-4 sm:p-6`} aria-labelledby="gallery-title">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-semibold" id="gallery-title"><ImageIcon className="h-5 w-5 text-[#B58B77]"/> My drawing collection</h2>
            <p className="mt-1 text-sm text-[#8B7868]">Your drawings, including work in progress, exactly as you colored them.</p>
          </div>
          <Link href="/todo" className="inline-flex items-center gap-2 rounded-full bg-[#E7EBDD] px-4 py-2 text-sm font-medium text-[#526448] hover:bg-[#DCE5D3]">Today's drawing <ArrowRight className="h-4 w-4"/></Link>
        </div>
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter drawings">
          {filterOptions.map((option) => <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => { setFilter(option.id); setLimit(12); }} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${filter === option.id ? "border-[#91AC88] bg-[#E4EBDD] text-[#426046]" : "border-[#E9D9C8] text-[#765D49] hover:bg-[#F7EFE5]"}`}>{option.text}</button>)}
        </div>
        {filtered.length ? <>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
            {filtered.slice(0, limit).map((entry) => <GalleryCard key={entry.date} entry={entry} today={today} onOpen={() => setSelectedDate(entry.date)}/>)}
          </div>
          {filtered.length > limit && <div className="mt-5 text-center"><Button type="button" variant="outline" className="rounded-full border-[#E9D9C8] text-[#765D49]" onClick={() => setLimit((n) => n + 12)}>Show more drawings</Button></div>}
        </> : <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D9C5B3] bg-[#F7EFE5]/45 px-5 py-8 text-center">
          <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-[#E9D7E9] text-[#765D80]"><Palette className="h-7 w-7"/></div>
          <h3 className="font-semibold">{entries.length ? "No drawings in this category" : "Your collection is waiting to bloom"}</h3>
          <p className="mt-1 max-w-sm text-sm text-[#8B7868]">{entries.length ? "Try another filter to see your drawings." : "Choose a drawing in your daily planner and complete tasks to bring it to life."}</p>
          {!entries.length && <Link href="/todo" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#D99A8F] px-4 py-2 text-sm font-medium text-white hover:bg-[#C98579]">Choose a drawing <ArrowRight className="h-4 w-4"/></Link>}
        </div>}
      </section>
      {selected && <DrawingDetail key={selected.date} entry={selected} today={today} proActive={proActive} onClose={() => setSelectedDate(null)}/>}
    </div>
  );
}
