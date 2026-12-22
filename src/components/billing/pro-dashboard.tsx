"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock3, Crown, FlaskConical, ReceiptText, ShieldCheck, Sparkles } from "lucide-react";
import { useAccount } from "@/components/auth/auth-gate";
import { Button } from "@/components/ui/button";
import { PRO_PRICE_TOMAN, formatToman, type PaymentStatus } from "@/lib/billing/plan";
import { useBilling } from "./use-billing";
import { premiumDrawingIds, drawings, CharacterDrawing } from "@/components/drawings/character-drawing";

const panel = "rounded-[1.65rem] border border-[#E9D9C8] bg-[#FFFCF6] text-[#493326] shadow-[0_5px_18px_rgba(115,82,55,0.06)]";
const free = ["Daily planner and seven drawings", "Task rewards and drawing gallery", "Calendar, goals and notes", "Pomodoro and 7 / 30-day statistics", "Cloud account and saved progress"];
const premium = ["Everything in Free", "Three exclusive colorable characters (10 total)", "Daily planner PDF with your own drawing", "Export past days from your drawing gallery", "90-day statistics and extended history", "Download statistics as CSV and printable reports"];
const label: Record<PaymentStatus, string> = { initiated: "Started", pending: "Awaiting verification", paid: "Verified", cancelled: "Cancelled", failed: "Failed" };
const tone: Record<PaymentStatus, string> = { initiated: "bg-[#F4EDE2] text-[#806F5F]", pending: "bg-[#F7EDCF] text-[#82672D]", paid: "bg-[#DFECDD] text-[#46664A]", cancelled: "bg-[#F4EDE2] text-[#806F5F]", failed: "bg-[#F7E2DB] text-[#965F53]" };
const formatDate = (date: string) => new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function FeatureList({ items }: { items: string[] }) {
  return <ul className="space-y-3">{items.map((item) => <li key={item} className="flex items-start gap-2 text-sm text-[#765D49]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#738E70]"/>{item}</li>)}</ul>;
}

export function ProDashboard() {
  const { user, configured, onExit } = useAccount();
  const { data, active, loading, error, refresh, request } = useBilling();
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [returnOrder, setReturnOrder] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setReturnOrder(params.get("order"));
    const result = params.get("result");
    if (result === "cancelled") setMessage("The test payment was cancelled. No real money was charged.");
    if (result === "retry") setMessage("The test payment could not be verified yet. You can retry from the payment history.");
    if (result === "invalid") setMessage("This payment return could not be matched to an order.");
  }, []);
  const confirmed = data?.payments.find((payment) => payment.id === returnOrder && payment.status === "paid");

  async function checkout() {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const payment = await request("checkout", "POST");
      const target = new URL(payment.checkoutUrl);
      if (target.origin !== "https://sandbox.zarinpal.com" || !/^\/pg\/StartPay\/S[A-Za-z0-9]{35}$/.test(target.pathname)) throw new Error("Invalid sandbox checkout.");
      window.location.assign(target.href);
    } catch (problem) {
      setMessage(problem instanceof Error ? problem.message : "Could not open the test gateway.");
      setBusy(false); void refresh();
    }
  }

  async function verify(id: string) {
    setChecking(id); setMessage("");
    try { await request("verify", "POST", { order: id }); setReturnOrder(id); await refresh(); }
    catch (problem) { setMessage(problem instanceof Error ? problem.message : "Could not verify the payment."); }
    finally { setChecking(null); }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-3xl font-semibold tracking-tight">Daily Planner Pro</h1><p className="mt-1 text-sm text-muted-foreground">A little more space for your planning and progress.</p></div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D9CB] bg-[#FFFCF6] px-3 py-1.5 text-xs font-medium text-[#765D49]"><FlaskConical className="h-4 w-4 text-[#9677B1]"/> Sandbox mode</span>
      </header>
      <section className={`${panel} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6`}>
        <div className="flex items-center gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#F7EDCF]"><Crown className="h-6 w-6 text-[#A77D35]"/></div><div><h2 className="font-semibold">{active ? "Your Pro membership is active" : "Your plan: Free"}</h2><p className="mt-0.5 text-sm text-[#8B7868]">{active && data?.expiresAt ? `Active until ${formatDate(data.expiresAt)}` : loading && user ? "Checking account…" : "You can keep using all your current features for free."}</p></div></div>
        {active && <Link href="/weekly" className="inline-flex items-center gap-1.5 rounded-full bg-[#E4EBDD] px-4 py-2 text-sm font-medium text-[#526448]">Open Pro statistics <ArrowRight className="h-4 w-4"/></Link>}
      </section>
      <div className="flex items-start gap-3 rounded-2xl border border-[#DCD0E7] bg-[#F1E9F7] p-4 text-sm text-[#635078]"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0"/><p><strong>Test payments only.</strong> Checkout uses the ZarinPal sandbox. No real money will be charged. Do not enter real card details. This is a one-time 30-day test subscription with no automatic renewal.</p></div>
      {(message || confirmed) && <div role="status" className={`rounded-2xl border p-4 text-sm ${confirmed ? "border-[#BDD5B9] bg-[#E4EBDD] text-[#46664A]" : "border-[#E9D9C8] bg-[#FFFCF6] text-[#765D49]"}`}>{confirmed ? `Test payment verified! ${confirmed.ref_id ? `Reference: ${confirmed.ref_id}. ` : ""}Your subscription has been recorded.` : message}</div>}
      {error && user && <div role="alert" className="rounded-2xl border border-[#E7B5AA] bg-[#FFF1EC] p-4 text-sm text-[#965F53]">{error} <button type="button" onClick={() => void refresh()} className="font-medium underline">Retry</button></div>}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className={`${panel} flex flex-col gap-5 p-6`}>
          <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Free</h2>{!active && <span className="rounded-full bg-[#E4EBDD] px-3 py-1 text-xs font-medium text-[#526448]">Current plan</span>}</div>
          <div><span className="text-3xl font-semibold">Free</span><p className="mt-1 text-sm text-[#8B7868]">All of your existing features</p></div>
          <div className="border-t border-[#E9D9C8] pt-5"><FeatureList items={free}/></div>
          <Link href="/todo" className="mt-auto rounded-full border border-[#E9D9C8] px-4 py-2.5 text-center text-sm font-medium text-[#765D49] hover:bg-[#F7EFE5]">Keep planning</Link>
        </section>
        <section className="flex flex-col gap-5 rounded-[1.65rem] border border-[#D6C28B] bg-[#FFF9E9] p-6 text-[#493326] shadow-[0_5px_18px_rgba(115,82,55,0.06)]">
          <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-xl font-semibold"><Crown className="h-5 w-5 text-[#A77D35]"/> Pro</h2><span className="rounded-full bg-[#F5E5B8] px-3 py-1 text-xs font-medium text-[#82672D]">{active ? "Current plan" : "30-day test"}</span></div>
          <div><span className="text-3xl font-semibold tabular-nums">{PRO_PRICE_TOMAN.toLocaleString("en-US")}</span><span className="ml-1.5 text-sm text-[#765D49]">toman / 30 days</span><p className="mt-1 text-sm text-[#8B7868]">Demo price — no real charge</p></div>
          <div className="border-t border-[#E9D9C8] pt-5"><FeatureList items={premium}/></div>
          <div className="mt-auto">
            {!user ? <Button onClick={onExit} disabled={!configured} className="w-full rounded-full bg-[#D99A8F] text-white hover:bg-[#C98579]">Sign in to test Pro</Button> : <Button onClick={checkout} disabled={busy || loading || !data?.ready} className="w-full rounded-full bg-[#91AC88] text-[#263D29] hover:bg-[#A9BCA1]"><Sparkles className="h-4 w-4"/>{busy ? "Opening sandbox…" : active ? "Extend 30 days (test)" : "Upgrade to Pro (test)"}</Button>}
            {user && data && !data.ready && <p className="mt-2 text-xs text-[#965F53]">The administrator must finish the server setup before checkout.</p>}
            <p className="mt-2 text-center text-xs text-[#8B7868]">Redirects to the official sandbox.</p>
          </div>
        </section>
      </div>
      <section className={`${panel} p-5 sm:p-6`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Crown className="h-5 w-5 text-[#A77D35]"/> Pro drawing collection</h2>
          {active && <Link href="/todo" className="inline-flex items-center gap-1.5 rounded-full bg-[#E4EBDD] px-4 py-2 text-sm font-medium text-[#526448]">Choose a drawing <ArrowRight className="h-4 w-4"/></Link>}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {premiumDrawingIds.map((id) => <div key={id} className="rounded-2xl border border-[#E6D8B5] bg-[#FFF9E9] p-3 text-center">
            <div className="mx-auto max-w-[190px]"><CharacterDrawing drawingId={id} isColored={() => true} bonusCount={3} sad={false}/></div>
            <p className="mt-1 text-sm font-medium text-[#765D49]">{drawings[id].title}</p>
          </div>)}
        </div>
        <p className="mt-3 text-xs text-[#8B7868]">All seven original drawings remain free. Your saved drawings remain in your gallery when Pro expires.</p>
      </section>
      <section className={`${panel} p-5 sm:p-6`}>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><ReceiptText className="h-5 w-5 text-[#B58B77]"/> Test payment history</h2>
        {!user ? <p className="mt-4 text-sm text-[#8B7868]">Sign in to see payments for your own account.</p> : loading && !data ? <p className="mt-4 text-sm text-[#8B7868]">Loading your transactions…</p> : data?.payments.length ? (
          <ul className="mt-4 divide-y divide-[#E9D9C8]">{data.payments.map((payment) => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-[140px]"><p className="font-semibold">{formatToman(payment.amount_rial)} <span className="font-normal text-[#8B7868]">· test</span></p><p className="mt-1 text-xs text-[#8B7868]">{formatDate(payment.created_at)}{payment.ref_id ? ` · Ref ${payment.ref_id}` : ""}</p></div>
            <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-medium ${tone[payment.status]}`}>{label[payment.status]}</span>{["pending","cancelled"].includes(payment.status) && <Button variant="outline" size="sm" disabled={checking !== null || !data.ready} onClick={() => void verify(payment.id)}><Clock3 className="h-3.5 w-3.5"/>{checking === payment.id ? "Checking…" : "Check payment"}</Button>}</div>
          </li>)}</ul>
        ) : <p className="mt-4 text-sm text-[#8B7868]">No test payments yet.</p>}
      </section>
    </div>
  );
}
