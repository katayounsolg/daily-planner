"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "@/components/auth/auth-gate";
import type { BillingStatus } from "@/lib/billing/plan";

export function useBilling() {
  const { user, getAccessToken } = useAccount();
  const [data, setData] = useState<BillingStatus | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!user);
  const sequence = useRef(0);

  const request = useCallback(async (endpoint: string, method: "GET" | "POST" = "GET", body?: unknown) => {
    const token = await getAccessToken?.();
    if (!token) throw new Error("Please sign in first.");
    const response = await fetch("/api/billing/" + endpoint, {
      method, cache: "no-store",
      headers: { Authorization: "Bearer " + token, ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
      ...(method === "POST" ? { body: JSON.stringify(body ?? {}) } : {}),
    });
    const parsed = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof parsed.error === "string" ? parsed.error : "Billing service unavailable.");
    return parsed;
  }, [getAccessToken]);

  const refresh = useCallback(async () => {
    const current = ++sequence.current;
    if (!user) { setData(null); setLoading(false); setError(""); return; }
    setLoading(true);
    try {
      const result = await request("status") as BillingStatus;
      if (sequence.current === current) { setData(result); setError(""); }
    } catch (problem) {
      if (sequence.current === current) { setData(null); setError(problem instanceof Error ? problem.message : "Could not load subscription."); }
    } finally { if (sequence.current === current) setLoading(false); }
  }, [user, request]);

  useEffect(() => {
    void refresh();
    const update = () => { void refresh(); };
    window.addEventListener("focus", update);
    const timer = window.setInterval(update, 60_000);
    return () => { sequence.current++; window.removeEventListener("focus", update); window.clearInterval(timer); };
  }, [refresh]);

  return { data, error, loading, active: !!data?.active && !!data.expiresAt && Date.parse(data.expiresAt) > Date.now(), refresh, request };
}
