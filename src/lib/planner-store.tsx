"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { STORAGE_KEYS, todayKey } from "@/lib/app-data";

export type SyncStatus = "local" | "saved" | "saving" | "offline" | "conflict";
type Listener = () => void;

export interface PlannerStore {
  get: (key: string) => string | null;
  keys: () => string[];
  set: (key: string, raw: string) => void;
  subscribe: (listener: Listener) => () => void;
  getStatus: () => SyncStatus;
}

export const tasksForDate = (date: string) => `daily-planner-tasks-${date}`;
const knownKeys = new Set<string>(Object.values(STORAGE_KEYS));
export function isPlannerKey(key: string) {
  return knownKeys.has(key) || /^daily-planner-(tasks|task-sections|annotations|day-finished|drawing-choice)-\d{4}-\d{2}-\d{2}$/.test(key);
}

function safeRead(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function validJSON(raw: string) {
  try { JSON.parse(raw); return true; } catch { return false; }
}

// The original anonymous browser data stays separate from every account.
export function guestEntries(): Record<string, string> {
  const values: Record<string, string> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !isPlannerKey(key) || key === STORAGE_KEYS.tasks) continue;
      const raw = safeRead(key);
      if (raw !== null && validJSON(raw)) values[key] = raw;
    }
  } catch {}
  const legacy = safeRead(STORAGE_KEYS.tasks);
  const todayTasks = tasksForDate(todayKey());
  if (!values[todayTasks] && !safeRead("dp.legacy-tasks-migrated") && legacy !== null && validJSON(legacy)) {
    values[todayTasks] = legacy;
  }
  return values;
}

export function prepareGuestStore() {
  try {
    const key = tasksForDate(todayKey());
    const previous = safeRead(STORAGE_KEYS.tasks);
    if (!safeRead("dp.legacy-tasks-migrated") && previous !== null && validJSON(previous)) {
      if (safeRead(key) === null) window.localStorage.setItem(key, previous);
      window.localStorage.setItem("dp.legacy-tasks-migrated", "true");
    }
  } catch {}
}

export const guestStore: PlannerStore = {
  get: safeRead,
  keys() {
    try { return Object.keys(window.localStorage).filter(isPlannerKey); } catch { return []; }
  },
  set(key, raw) {
    if (!isPlannerKey(key)) return;
    if (safeRead(key) === raw) return;
    window.localStorage.setItem(key, raw);
    window.dispatchEvent(new CustomEvent("dp-storage", { detail: key }));
  },
  subscribe(listener) {
    window.addEventListener("storage", listener);
    window.addEventListener("dp-storage", listener);
    return () => {
      window.removeEventListener("storage", listener);
      window.removeEventListener("dp-storage", listener);
    };
  },
  getStatus: () => "local",
};

type Pending = { raw: string; base: number | null };
type CloudRow = { data_key: string; payload: { value: unknown }; revision: number };

export class CloudPlannerStore implements PlannerStore {
  private values = new Map<string, string>();
  private revisions = new Map<string, number>();
  private pending = new Map<string, Pending>();
  private listeners = new Set<Listener>();
  private status: SyncStatus = "saved";
  private working = false;
  private stopped = false;
  private retryRequested = false;
  private cacheKey: string;
  private remoteCount = 0;
  private editVersion = 0;

  constructor(private client: SupabaseClient, private userId: string) {
    this.cacheKey = `dp.cloud.pending.${userId}`;
  }

  get = (key: string) => this.values.get(key) ?? null;
  keys = () => [...this.values.keys()];
  getStatus = () => this.status;
  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private emit() { if (!this.stopped) for (const listener of this.listeners) listener(); }
  private setStatus(status: SyncStatus) {
    this.status = status;
    this.emit();
  }

  private persistPending() {
    try {
      if (this.pending.size) {
        window.localStorage.setItem(this.cacheKey, JSON.stringify([...this.pending.entries()]));
      } else {
        window.localStorage.removeItem(this.cacheKey);
      }
    } catch {
      // The pending edits remain in memory; the account bar warns on failed sync.
    }
  }

  private async fetchRows() {
    const rows: CloudRow[] = [];
    const size = 200;
    for (let offset = 0; ; offset += size) {
      const { data, error } = await this.client.from("planner_data")
        .select("data_key,payload,revision")
        .eq("user_id", this.userId)
        .order("data_key")
        .range(offset, offset + size - 1);
      if (error) throw new Error(error.message);
      const page = (data ?? []) as CloudRow[];
      rows.push(...page);
      if (page.length < size) break;
    }
    return rows;
  }

  private installRows(rows: CloudRow[]) {
    this.values.clear();
    this.revisions.clear();
    this.remoteCount = rows.length;
    for (const row of rows) {
      if (!isPlannerKey(row.data_key) || !row.payload || !("value" in row.payload)) continue;
      const raw = JSON.stringify(row.payload.value);
      if (raw === undefined) continue;
      this.values.set(row.data_key, raw);
      this.revisions.set(row.data_key, Number(row.revision));
    }
  }

  async load() {
    const rows = await this.fetchRows();
    if (this.stopped) return;
    this.installRows(rows);
    try {
      const raw = safeRead(this.cacheKey);
      const entries = raw ? JSON.parse(raw) as [string, Pending][] : [];
      for (const [key, pending] of entries) {
        if (isPlannerKey(key) && pending && typeof pending.raw === "string" && validJSON(pending.raw) && (pending.base === null || Number.isSafeInteger(pending.base))) {
          // A request may have succeeded immediately before a closed browser.
          if (this.values.get(key) === pending.raw) continue;
          this.pending.set(key, pending);
          this.values.set(key, pending.raw);
        }
      }
    } catch {}
    this.persistPending();
    this.setStatus(this.pending.size ? "saving" : "saved");
  }

  canImport = () => this.remoteCount === 0 && this.pending.size === 0 && this.values.size === 0;
  hasPending = () => this.pending.size > 0;
  stop = () => { this.stopped = true; this.listeners.clear(); };

  set = (key: string, raw: string) => {
    if (this.stopped || !isPlannerKey(key) || !validJSON(raw) || this.values.get(key) === raw) return;
    this.editVersion++;
    const before = this.pending.get(key);
    this.values.set(key, raw);
    this.pending.set(key, { raw, base: before ? before.base : this.revisions.get(key) ?? null });
    this.persistPending();
    this.emit();
    if (this.status !== "conflict") void this.flush();
  };

  importGuest(entries: Record<string, string>) {
    if (!this.canImport()) throw new Error("This account already has planner data.");
    this.editVersion++;
    for (const [key, raw] of Object.entries(entries)) {
      if (!isPlannerKey(key) || !validJSON(raw)) continue;
      this.values.set(key, raw);
      this.pending.set(key, { raw, base: null });
    }
    this.persistPending();
    this.emit();
    void this.flush();
  }

  retry = () => { void this.flush(); };
  refresh = () => { if (!this.pending.size && !this.working && !this.stopped) void this.useCloudCopy(); };

  // Only after explicit user confirmation: load cloud data without overwriting it.
  async useCloudCopy() {
    if (this.working || this.stopped) return false;
    const version = this.editVersion;
    try {
      const rows = await this.fetchRows();
      if (this.stopped || this.working || this.editVersion !== version) return false;
      this.pending.clear();
      this.installRows(rows);
      this.persistPending();
      this.setStatus("saved");
      return true;
    } catch {
      this.setStatus("offline");
      return false;
    }
  }

  private async flush() {
    if (this.stopped) return;
    if (this.working) { this.retryRequested = true; return; }
    if (!this.pending.size) { this.setStatus("saved"); return; }
    this.working = true;
    this.setStatus("saving");
    try {
      while (this.pending.size && !this.stopped) {
        const [key, pending] = this.pending.entries().next().value as [string, Pending];
        const payload = { value: JSON.parse(pending.raw) };
        const result = pending.base === null
          ? await this.client.from("planner_data").insert({ user_id: this.userId, data_key: key, payload }).select("revision").single()
          : await this.client.from("planner_data").update({ payload }).eq("user_id", this.userId).eq("data_key", key).eq("revision", pending.base).select("revision").maybeSingle();
        if (this.stopped) return;
        if (result.error || !result.data) {
          this.setStatus(result.error?.code === "23505" || !result.error ? "conflict" : "offline");
          return;
        }
        const revision = Number(result.data.revision);
        this.revisions.set(key, revision);
        const latest = this.pending.get(key);
        if (latest?.raw === pending.raw) this.pending.delete(key);
        else if (latest) this.pending.set(key, { ...latest, base: revision });
        this.persistPending();
      }
      if (!this.stopped) this.setStatus("saved");
    } catch {
      if (!this.stopped) this.setStatus("offline");
    } finally {
      this.working = false;
      const retry = this.retryRequested;
      this.retryRequested = false;
      if (retry && !this.stopped && this.status !== "conflict" && this.status !== "offline" && this.pending.size) void this.flush();
    }
  }
}

const StoreContext = createContext<PlannerStore>(guestStore);
export function PlannerStoreProvider({ store, children }: { store: PlannerStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function usePlannerStore() { return useContext(StoreContext); }

