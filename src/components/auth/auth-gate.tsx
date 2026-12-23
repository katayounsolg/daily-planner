"use client";

import Link from "next/link";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { createClient, isAuthError, isAuthRetryableFetchError, type Session, type SupabaseClient, type User } from "@supabase/supabase-js";
import { ArrowRight, CalendarCheck, Cloud, Eye, EyeOff, LogOut, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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

const authInputClass = "h-12 w-full min-w-0 rounded-xl border border-[#D8CBBE] bg-[#FFFDF9] px-3.5 text-base text-[#493326] outline-none transition-colors placeholder:text-[#A69586] focus:border-[#829E7F] focus:ring-4 focus:ring-[#DCE7D8] [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#FFFDF9] [&:-webkit-autofill]:[-webkit-text-fill-color:#493326] [&::-ms-reveal]:hidden";
const authLinkClass = "font-medium text-[#765D49] underline-offset-4 hover:text-[#493326] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#829E7F]";

function PasswordField({ id, label, value, onChange, visible, onToggle, autoComplete, minLength, onForgot }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  onForgot?: () => void;
}) {
  const toggleLabel = `${visible ? "Hide" : "Show"} ${label.toLowerCase()}`;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {onForgot && <button type="button" onClick={onForgot} className={`text-xs ${authLinkClass}`}>Forgot password?</button>}
      </div>
      <div className="relative">
        <input id={id} name={id} type={visible ? "text" : "password"} autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} minLength={minLength} aria-describedby={minLength ? `${id}-hint` : undefined} value={value} onChange={(e) => onChange(e.target.value)} required className={`${authInputClass} pr-12`}/>
        <button type="button" aria-label={toggleLabel} aria-controls={id} title={toggleLabel} onClick={onToggle} className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-lg text-[#8B7868] transition-colors hover:bg-[#F4E9DE] hover:text-[#493326] focus-visible:outline-2 focus-visible:outline-[#829E7F]">
          {visible ? <EyeOff className="size-[19px]" aria-hidden="true"/> : <Eye className="size-[19px]" aria-hidden="true"/>}
        </button>
      </div>
      {minLength && <p id={`${id}-hint`} className="text-xs text-[#8B7868]">At least {minLength} characters</p>}
    </div>
  );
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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function changeMode(next: "login" | "signup" | "reset") {
    setMode(next); setMessage(""); setError(""); setPassword(""); setConfirm("");
    setShowPassword(false); setShowConfirm(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(""); setMessage("");
    setShowPassword(false); setShowConfirm(false);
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
          setMessage("If registration is accepted, check your email to confirm your account.");
          setPassword(""); setConfirm("");
        }
      } else if (mode === "reset") {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
        if (error) throw error;
        setMessage("If your email is registered and delivery is enabled, you’ll receive a reset link.");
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
        if (isAuthRetryableFetchError(problem) || problem instanceof TypeError || code === "request_timeout" || code === "unexpected_failure") {
          setError("The sign-in service could not be reached. Check your internet connection and try again. (Connection error)");
        } else if (code === "invalid_credentials" || code === "user_not_found") {
          setError("The email or password is incorrect. Check your details and try again. (Invalid credentials)");
        } else if (code === "over_request_rate_limit" || (isAuthError(problem) && problem.status === 429)) {
          setError("Too many sign-in attempts. Wait a few minutes and try again. (Rate limit)");
        } else if (isAuthError(problem) && (problem.status === 401 || problem.status === 403)) {
          setError("The sign-in service rejected the request. Please contact the planner administrator. (Access error)");
        } else {
          setError("Could not sign in. Please try again or contact the planner administrator. (Sign-in error)");
        }
      } else {
        setError(problem instanceof Error ? problem.message : "Something went wrong. Please try again.");
      }
    } finally { setBusy(false); }
  }

  const creatingPassword = recovery || mode === "signup";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF5EE] bg-[radial-gradient(ellipse_at_12%_10%,#E1EBDD_0%,transparent_43%),radial-gradient(ellipse_at_90%_88%,#F2DDD8_0%,transparent_45%)] px-4 py-8 text-[#493326] [color-scheme:light] sm:py-12">
      <section aria-labelledby="auth-heading" className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[1.8rem] border border-[#E6D8CB] bg-[#FFFCF6] px-6 pb-6 pt-7 shadow-[0_14px_45px_rgba(115,82,55,0.10)] sm:px-8 sm:pb-7 sm:pt-8">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#BBD3B8] via-[#F1DDA6] to-[#E9B5B1]" aria-hidden="true"/>
        <div className="mb-6 text-center">
          <div className="mx-auto mb-2 grid size-12 place-items-center rounded-[17px] bg-[#E4EBDD] text-[#627C5D]"><CalendarCheck className="size-6" aria-hidden="true"/></div>
          <p className="mb-3 text-sm font-semibold text-[#765D49]">Daily Planner</p>
          <h1 id="auth-heading" className="text-[1.65rem] font-semibold leading-tight tracking-tight">{recovery ? "Choose a new password" : mode === "signup" ? "Create an account" : mode === "reset" ? "Reset your password" : "Welcome back"}</h1>
          {mode === "reset" && !recovery && <p className="mt-2 text-sm text-[#8B7868]">We'll email you a reset link.</p>}
        </div>
        <form onSubmit={submit} className="space-y-3.5">
          {!recovery && mode === "signup" && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-sm font-medium">Name</label>
              <input id="auth-name" name="name" autoComplete="given-name" maxLength={70} value={name} onChange={(e) => setName(e.target.value)} required className={authInputClass}/>
            </div>
          )}
          {!recovery && (
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-sm font-medium">Email</label>
              <input id="auth-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} required className={authInputClass}/>
            </div>
          )}
          {(recovery || mode !== "reset") && (
            <PasswordField id="auth-password" label="Password" value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword((shown) => !shown)} autoComplete={creatingPassword ? "new-password" : "current-password"} minLength={creatingPassword ? 8 : undefined} onForgot={!recovery && mode === "login" ? () => changeMode("reset") : undefined}/>
          )}
          {creatingPassword && (
            <PasswordField id="auth-confirm-password" label="Confirm password" value={confirm} onChange={setConfirm} visible={showConfirm} onToggle={() => setShowConfirm((shown) => !shown)} autoComplete="new-password"/>
          )}
          {error && <p role="alert" className="rounded-xl bg-[#F9E3DF] p-3 text-sm text-[#993C3C]">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-[#E4EBDD] p-3 text-sm text-[#526448]">{message}</p>}
          <Button type="submit" disabled={busy} className="mt-1 h-12 w-full gap-2 rounded-xl bg-[#E4B0A7] text-base font-semibold text-[#493326] shadow-[0_3px_8px_rgba(164,104,96,0.12)] hover:bg-[#DBA198] focus-visible:ring-[#E8BCB3]">
            {busy ? "Please wait…" : recovery ? "Update password" : mode === "signup" ? "Sign up" : mode === "reset" ? "Send reset link" : "Sign in"}
            {!busy && <ArrowRight className="size-4" aria-hidden="true"/>}
          </Button>
        </form>
        {!recovery && (
          <div className="mt-5 text-center text-sm text-[#765D49]">
            {mode === "login" ? <p>New here? <button type="button" className={`font-semibold ${authLinkClass}`} onClick={() => changeMode("signup")}>Create an account</button></p> : <button type="button" className={authLinkClass} onClick={() => changeMode("login")}>Back to sign in</button>}
            <div className="mt-4 border-t border-[#E9D9C8] pt-4">
              <button type="button" onClick={onGuest} className={`inline-flex items-center gap-1.5 ${authLinkClass}`}>Continue as guest <ArrowRight className="size-3.5" aria-hidden="true"/></button>
              <p className="mt-1 text-[11px] text-[#8B7868]">Guest data stays in this browser.</p>
            </div>
          </div>
        )}
      </section>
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

