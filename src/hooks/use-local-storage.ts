// Local guest data and authenticated cloud data share the same interface.
"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type SetStateAction } from "react";
import { type Task, todayKey } from "@/lib/app-data";
import { tasksForDate, usePlannerStore } from "@/lib/planner-store";
import { toast } from "sonner";

function parse<T>(raw: string | null, fallback: T): T {
  try { return raw === null ? fallback : JSON.parse(raw) as T; }
  catch { return fallback; }
}

export function useLocalStorage<T>(key: string, initialValue: T) {
  const store = usePlannerStore();
  const fallback = useRef(initialValue);
  const read = useCallback(() => store.get(key), [store, key]);
  const raw = useSyncExternalStore(store.subscribe, read, () => null);
  const value = useMemo(() => parse(raw, fallback.current), [raw, key]);
  const setValue = useCallback((next: SetStateAction<T>) => {
    const current = parse(store.get(key), fallback.current);
    const resolved = typeof next === "function" ? (next as (value: T) => T)(current) : next;
    try {
      const encoded = JSON.stringify(resolved);
      if (encoded !== undefined) store.set(key, encoded);
    } catch { toast.error("Could not save your changes on this device."); }
  }, [store, key]);
  const reset = useCallback(() => setValue(fallback.current), [setValue]);
  return { value, setValue, loaded: true, reset };
}

export function useDailyTasks(date?: string) {
  const [day, setDay] = useState(todayKey);
  useEffect(() => {
    if (date) return;
    const update = () => setDay(todayKey());
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, [date]);
  return useLocalStorage<Task[]>(tasksForDate(date ?? day), []);
}

export function useTaskDays(days: string[]): Task[][] {
  const store = usePlannerStore();
  const key = days.join(",");
  const read = useCallback(() => JSON.stringify(key.split(",").map((date) => store.get(tasksForDate(date)))), [store, key]);
  const raw = useSyncExternalStore(store.subscribe, read, () => "[]");
  return useMemo(() => (JSON.parse(raw) as (string | null)[]).map((value) => parse<Task[]>(value, [])), [raw]);
}
