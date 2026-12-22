import { authenticate, adminClient, json } from "@/lib/billing/server";

export async function GET(request: Request) {
  try {
    const auth = await authenticate(request);
    if (!auth) return json({ error: "Sign in first." }, 401);
    const [sub, payments] = await Promise.all([
      auth.client.from("billing_subscriptions").select("expires_at").eq("user_id", auth.user.id).maybeSingle(),
      auth.client.from("billing_payments").select("id,amount_rial,status,ref_id,created_at,paid_at,expires_at").eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(50),
    ]);
    if (sub.error || payments.error) return json({ error: "Billing setup is incomplete. Ask the administrator to apply the database migration." }, 503);
    const expiresAt = sub.data?.expires_at ?? null;
    return json({ active: !!expiresAt && Date.parse(expiresAt) > Date.now(), expiresAt, ready: !!adminClient(), payments: payments.data ?? [] });
  } catch { return json({ error: "Could not load subscription details. Try again." }, 503); }
}
