"use client";

import Link from "next/link";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { createClient, type Session, type SupabaseClient, type User } from "@supabase/supabase-js";
import { CalendarCheck, Cloud, LogOut, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STORAGE_KEYS } from "@/lib/app-data";
import { CloudPlannerStore, guestEntries, guestStore, PlannerStoreProvider, prepareGuestStore, usePlannerStore } from "@/lib/planner-store";

export type PublicAuthConfig = { url: string; key: string };
type AccountInfo = {
  user: User | null;
  configured: boolean;
  onExit: () => void;
  cloud?: CloudPlannerStore;
  getAccessToken?: () => Promise<string | null>;
};
const AccountContext = createContext<AccountInfo>({ user: null, configured: false, onExit: () => {} });

export function useAccount() { return useContext(AccountContext); }

function Loading({ label = "Loading your planner…" }: { label?: string }) {
  return <div role="status" className="flex min-h-[65vh] items-center justify-center text-sm text-muted-foreground">{label}</div>;
}

function AuthScreen({ client, onGuest, recovery, onRecovered }: {
  client: SupabaseClient;
  onGuest: () => void;
  recovery: boolean;
  onRecovered: () => void;
}) {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function changeMode(next: "login" | "signup" | "reset") {
    setMode(next); setMessage(""); setError(""); setPassword(""); setConfirm("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(""); setMessage("");
    if ((recovery || mode === "signup") && (password.length < 8 || password !== confirm)) {
      setError("Use at least 8 characters and make sure the passwords match.");
      return;
    }
    setBusy(true);
    try {
      if (recovery) {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        setPassword(""); setConfirm("");
        onRecovered();
        toast.success("Password updated.");
      } else if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email: email.trim(), password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("If registration is accepted, check your email for the confirmation link, then return to sign in.");
          setPassword(""); setConfirm("");
        }
      } else if (mode === "reset") {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
        if (error) throw error;
        setMessage("If this address is registered and email delivery is enabled, you will receive a reset link.");
      } else {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (problem) {
      const code = typeof problem === "object" && problem !== null && "code" in problem ? String(problem.code) : "";
      if (code === "email_address_not_authorized" || code === "over_email_send_rate_limit") {
        setError("Email delivery is restricted or temporarily limited. Please try later or contact the planner administrator.");
      } else if (code === "email_not_confirmed") {
        setError("Please confirm your email before signing in.");
      } else if (mode === "login" && !recovery) {
        setError("Could not sign in. Check your email and password, or try again.");
      } else {
        setError(problem instanceof Error ? problem.message : "Something went wrong. Please try again.");
      }
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-[#FAF5EE] px-4 py-10 text-[#493326] sm:flex sm:items-center sm:justify-center">
      <div className="mx-auto w-full max-w-[440px] rounded-[2rem] border border-[#E9D9C8] bg-[#FFFCF6] p-6 shadow-[0_12px_42px_rgba(115,82,55,0.10)] sm:p-9">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#E4EBDD] text-[#627C5D]"><CalendarCheck className="h-6 w-6"/></div>
          <div><p className="text-sm font-semibold text-[#765D49]">Daily Planner</p><p className="text-xs text-[#9A8572]">Make every day a little more colorful.</p></div>
        </div>
        <h1 className="text-2xl font-semibold">{recovery ? "Choose a new password" : mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Welcome back"}</h1>
        <p className="mb-6 mt-2 text-sm text-[#8B7868]">{recovery ? "Enter your new password to continue." : mode === "reset" ? "We'll send you a link to reset your password." : "Save your tasks, drawings and progress across devices."}</p>
        <form onSubmit={submit} className="space-y-4">
          {!recovery && mode === "signup" && (
            <label className="block space-y-1.5 text-sm font-medium">Name<Input autoComplete="given-name" maxLength={70} value={name} onChange={(e) => setName(e.target.value)} required className="bg-white text-[#493326]"/></label>
          )}
          {!recovery && (
            <label className="block space-y-1.5 text-sm font-medium">Email<Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="bg-white text-[#493326]"/></label>
          )}
          {(recovery || mode !== "reset") && (
            <label className="block space-y-1.5 text-sm font-medium">Password<Input type="password" autoComplete={recovery || mode === "signup" ? "new-password" : "current-password"} minLength={recovery || mode === "signup" ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required className="bg-white text-[#493326]"/></label>
          )}
          {(recovery || mode === "signup") && (
            <label className="block space-y-1.5 text-sm font-medium">Confirm password<Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required className="bg-white text-[#493326]"/></label>
          )}
          {error && <p role="alert" className="rounded-xl bg-[#F9E3DF] p-3 text-sm text-[#993C3C]">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-[#E4EBDD] p-3 text-sm text-[#526448]">{message}</p>}
          <Button type="submit" disabled={busy} className="w-full rounded-full bg-[#D99A8F] text-white hover:bg-[#C98579]">{busy ? "Please wait…" : recovery ? "Update password" : mode === "signup" ? "Sign up" : mode === "reset" ? "Send reset link" : "Sign in"}</Button>
        </form>
        {!recovery && (
          <div className="mt-5 space-y-3 text-center text-sm text-[#765D49]">
            {mode === "login" ? <><div>New here? <button type="button" className="font-semibold underline" onClick={() => changeMode("signup")}>Create an account</button></div><button type="button" className="underline" onClick={() => changeMode("reset")}>Forgot password?</button></> : <button type="button" className="underline" onClick={() => changeMode("login")}>Back to sign in</button>}
            <div className="border-t border-[#E9D9C8] pt-3"><button type="button" className="underline" onClick={onGuest}>Continue as guest</button><p className="mt-1 text-xs text-[#9A8572]">Guest data stays in this browser.</p></div>
          </div>
        )}
      </div>
    </main>
  );
}

function CloudWorkspace({ client, user, children }: { client: SupabaseClient; user: User; children: ReactNode }) {
  const [cloud, setCloud] = useState<CloudPlannerStore | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [importData, setImportData] = useState<Record<string, string> | null>(null);

  function setAccountName(store: CloudPlannerStore) {
    if (store.get(STORAGE_KEYS.userName) === null) {
      const name = user.user_metadata?.display_name || user.email?.split("@")[0] || "there";
      store.set(STORAGE_KEYS.userName, JSON.stringify(String(name).slice(0, 70)));
    }
  }

  useEffect(() => {
    const store = new CloudPlannerStore(client, user.id);
    let active = true;
    setError(null);
    setCloud(null);
    setImportData(null);
    store.load().then(() => {
      if (!active) return;
      const previous = guestEntries();
      if (store.canImport() && Object.keys(previous).length) setImportData(previous);
      else {
        setAccountName(store);
        store.retry();
      }
      setCloud(store);
    }).catch(() => {
      if (active) setError("Could not load your cloud planner. Check your connection or database setup.");
    });
    const retry = () => store.retry();
    window.addEventListener("online", retry);
    const refresh = () => { if (store.getStatus() !== "conflict") { if (store.hasPending()) store.retry(); else store.refresh(); } };
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("online", retry); window.removeEventListener("focus", refresh); store.stop(); };
    // Reload only when switching to another account or explicitly retrying.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, user.id, attempt]);

  const getAccessToken = useCallback(async () => {
    const { data } = await client.auth.getSession();
    return data.session?.user.id === user.id ? data.session.access_token : null;
  }, [client, user.id]);

  async function signOut() {
    if (cloud?.hasPending() && !window.confirm("Some edits have not synchronized. They will remain on this browser for this account. Sign out anyway?")) return;
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) toast.error("Could not sign out. Please try again.");
  }

  if (error) return (
    <div className="mx-auto mt-12 max-w-md space-y-4 rounded-2xl border bg-card p-6 text-center">
      <p role="alert">{error}</p>
      <div className="flex justify-center gap-2"><Button onClick={() => setAttempt((n) => n + 1)}>Retry</Button><Button variant="outline" onClick={signOut}>Sign out</Button></div>
    </div>
  );
  if (!cloud) return <Loading label="Loading your saved planner…"/>;
  if (importData) return (
    <div className="mx-auto mt-12 max-w-lg space-y-4 rounded-2xl border border-[#E9D9C8] bg-[#FFFCF6] p-6 text-center text-[#493326]">
      <h1 className="text-xl font-semibold">Bring your previous planner with you?</h1>
      <p className="text-sm text-[#8B7868]">This browser contains guest planner data. Import it only if it belongs to you. Your original browser copy will stay intact.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => { cloud.importGuest(importData); setAccountName(cloud); setImportData(null); }}>Import my planner</Button>
        <Button variant="outline" onClick={() => { setAccountName(cloud); setImportData(null); }}>Start fresh</Button>
      </div>
      <Button variant="ghost" onClick={signOut}>Sign out</Button>
    </div>
  );

  return (
    <AccountContext.Provider value={{ user, configured: true, onExit: signOut, cloud, getAccessToken }}>
      <PlannerStoreProvider store={cloud}>{children}</PlannerStoreProvider>
    </AccountContext.Provider>
  );
}

export function AuthGate({ config, children }: { config: PublicAuthConfig | null; children: ReactNode }) {
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [guest, setGuest] = useState(false);
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (!config) {
      prepareGuestStore(); setGuest(true); setReady(true); return;
    }
    const supabase = createClient(config.url, config.key);
    setClient(supabase);
    try {
      if (window.sessionStorage.getItem("dp.guest-session") === "true") {
        prepareGuestStore(); setGuest(true);
      }
    } catch {}
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") {
        setRecovery(false); setGuest(false);
        try { window.sessionStorage.removeItem("dp.guest-session"); } catch {}
      }
      setSession(next);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, [config]);

  function enterGuest() {
    prepareGuestStore();
    try { window.sessionStorage.setItem("dp.guest-session", "true"); } catch {}
    setGuest(true);
  }

  function exitGuest() {
    try { window.sessionStorage.removeItem("dp.guest-session"); } catch {}
    setGuest(false);
  }

  if (!ready) return <Loading/>;
  if (client && recovery) return <AuthScreen client={client} onGuest={enterGuest} recovery onRecovered={() => setRecovery(false)}/>;
  if (client && session) return <CloudWorkspace key={session.user.id} client={client} user={session.user}>{children}</CloudWorkspace>;
  if (client && !guest) return <AuthScreen client={client} onGuest={enterGuest} recovery={false} onRecovered={() => {}}/>;
  return (
    <AccountContext.Provider value={{ user: null, configured: !!client, onExit: exitGuest }}>
      <PlannerStoreProvider store={guestStore}>{children}</PlannerStoreProvider>
    </AccountContext.Provider>
  );
}

export function AccountBar() {
  const { user, configured, onExit, cloud } = useContext(AccountContext);
  const store = usePlannerStore();
  const status = useSyncExternalStore(store.subscribe, store.getStatus, () => store.getStatus());
  const { value: displayName } = useLocalStorage<string>(STORAGE_KEYS.userName, "");
  const name = user ? String(displayName || user.user_metadata?.display_name || user.email || "My account") : "Guest";
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-2.5 text-sm">
      <div className="flex min-w-0 items-center gap-2">
        <Link href="/account" className="flex min-w-0 items-center gap-2 rounded-md hover:text-primary focus-visible:outline focus-visible:outline-2" aria-label="Open my account">
          <UserRound className="h-4 w-4 shrink-0 text-muted-foreground"/>
          <span className="max-w-[180px] truncate font-medium" title={name}>{name}</span>
        </Link>
        {user ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><Cloud className="h-3.5 w-3.5"/>{status === "saved" ? "Cloud saved" : status === "saving" ? "Saving…" : status === "conflict" ? "Sync conflict" : "Not synced"}</span> : <span className="text-xs text-muted-foreground">{configured ? "Saved on this browser" : "Cloud not configured"}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {cloud && status === "offline" && <Button size="sm" variant="outline" onClick={cloud.retry}>Retry sync</Button>}
        {cloud && status === "conflict" && <Button size="sm" variant="outline" onClick={async () => {
          if (!window.confirm("Discard unsynced edits from this browser and load the saved cloud copy?")) return;
          if (!await cloud.useCloudCopy()) toast.error("Could not load cloud data. Try again.");
        }}>Use cloud copy</Button>}
        {user ? <Button size="sm" variant="ghost" className="gap-1" onClick={onExit}><LogOut className="h-4 w-4"/> Sign out</Button> : configured ? <Button size="sm" variant="outline" onClick={onExit}>Sign in</Button> : null}
      </div>
    </div>
  );
}

