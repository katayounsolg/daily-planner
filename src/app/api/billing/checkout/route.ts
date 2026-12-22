import { randomUUID } from "node:crypto";
import { adminClient, authenticate, json, requestPayment } from "@/lib/billing/server";
import { PRO_PRICE_RIAL } from "@/lib/billing/plan";

export async function POST(request: Request) {
  try {
    const auth = await authenticate(request);
    if (!auth) return json({ error: "Sign in before starting checkout." }, 401);
    const admin = adminClient();
    if (!admin) return json({ error: "Sandbox payment setup is incomplete." }, 503);
    const origin = new URL(request.url).origin;
    if (!origin.startsWith("https://") && !origin.startsWith("http://localhost:")) return json({ error: "Use the HTTPS website to start checkout." }, 400);
    // Prevent accidental/flooded creation of test orders per account.
    const { count, error: countError } = await admin.from("billing_payments").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id).gte("created_at", new Date(Date.now() - 60_000).toISOString());
    if (countError) return json({ error: "Billing database is not ready." }, 503);
    if ((count ?? 0) >= 3) return json({ error: "Please wait a minute before starting another test." }, 429);
    const id = randomUUID();
    const { error } = await admin.from("billing_payments").insert({ id, user_id: auth.user.id, amount_rial: PRO_PRICE_RIAL, status: "initiated", mode: "sandbox" });
    if (error) return json({ error: "Could not create a test order." }, 503);
    try {
      const callback = new URL("/api/billing/return", origin);
      callback.searchParams.set("order", id);
      const payment = await requestPayment(PRO_PRICE_RIAL, callback.toString(), id);
      const update = await admin.from("billing_payments").update({ authority: payment.authority, status: "pending" }).eq("id", id).eq("user_id", auth.user.id).eq("status", "initiated").select("id").single();
      if (update.error || !update.data) throw new Error("Could not store sandbox authority");
      return json({ checkoutUrl: payment.checkoutUrl, order: id });
    } catch {
      await admin.from("billing_payments").update({ status: "failed" }).eq("id", id).eq("status", "initiated");
      return json({ error: "ZarinPal sandbox could not start the test payment. No money was charged." }, 502);
    }
  } catch { return json({ error: "Could not start sandbox payment. Try again." }, 503); }
}
