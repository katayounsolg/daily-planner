import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

// Never switch this adapter to a real-money endpoint. Sandbox IDs are freely
// chosen UUIDs according to ZarinPal's official sandbox documentation.
export const SANDBOX = "https://sandbox.zarinpal.com";
const MERCHANT = process.env.ZARINPAL_SANDBOX_MERCHANT_ID || "b5e44752-6223-43ae-9b9e-5843e7d4feb0";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validOrder = (id: unknown): id is string => typeof id === "string" && UUID.test(id);
export const validAuthority = (authority: unknown): authority is string => typeof authority === "string" && /^S[A-Za-z0-9]{35}$/.test(authority);

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const publicKey = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
const privateKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const options = { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } };
function privilegedKey(key: string) {
  if (key.startsWith("sb_secret_")) return true;
  try { return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8")).role === "service_role"; } catch { return false; }
}
export function adminClient(): SupabaseClient | null {
  const endpoint = url(), key = privateKey();
  return endpoint && key && privilegedKey(key) ? createClient(endpoint, key, options) : null;
}
export async function authenticate(request: Request) {
  const endpoint = url(), key = publicKey();
  const header = request.headers.get("authorization");
  if (!endpoint || !key || !header?.startsWith("Bearer ")) return null;
  const token = header.slice(7);
  const auth = createClient(endpoint, key, options);
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return null;
  const client = createClient(endpoint, key, { ...options, global: { headers: { Authorization: "Bearer " + token } } });
  return { user: data.user, client };
}
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function gateway(path: "request" | "verify", body: Record<string, unknown>) {
  if (!UUID.test(MERCHANT)) throw new Error("Invalid sandbox merchant UUID");
  const response = await fetch(SANDBOX + "/pg/v4/payment/" + path + ".json", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ ...body, merchant_id: MERCHANT }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
  });
  const result = await response.json();
  if (!response.ok || !result || typeof result !== "object") throw new Error("Sandbox gateway unavailable");
  return result.data as { code?: number; authority?: string; ref_id?: number | string } | undefined;
}
export async function requestPayment(amount: number, callback: string, order: string) {
  const data = await gateway("request", { amount, currency: "IRR", description: "Daily Planner Pro - 30 day sandbox test", callback_url: callback, metadata: { order_id: order } });
  if (data?.code !== 100 || !validAuthority(data.authority)) throw new Error("Sandbox did not create an order");
  return { authority: data.authority, checkoutUrl: SANDBOX + "/pg/StartPay/" + data.authority };
}
export async function verifyPayment(admin: SupabaseClient, payment: { id: string; authority: string; amount_rial: number; status: string }) {
  if (!validAuthority(payment.authority) || !validOrder(payment.id) || !Number.isSafeInteger(payment.amount_rial) || payment.amount_rial <= 0) return { result: "invalid" as const };
  if (payment.status === "paid") return { result: "paid" as const };
  if (!["pending", "cancelled"].includes(payment.status)) return { result: "invalid" as const };
  const data = await gateway("verify", { amount: payment.amount_rial, authority: payment.authority });
  if (data?.code !== 100 && data?.code !== 101) return { result: "pending" as const };
  const ref = data.ref_id == null ? null : String(data.ref_id).slice(0, 100);
  const { error } = await admin.rpc("settle_sandbox_payment", { p_id: payment.id, p_authority: payment.authority, p_ref_id: ref });
  if (error) throw new Error("Could not save verified payment");
  return { result: "paid" as const };
}
