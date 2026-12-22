import { adminClient, authenticate, json, validOrder, verifyPayment } from "@/lib/billing/server";

export async function POST(request: Request) {
  try {
    const auth = await authenticate(request);
    if (!auth) return json({ error: "Sign in first." }, 401);
    const body = await request.json().catch(() => ({}));
    if (!validOrder(body?.order)) return json({ error: "Invalid order." }, 400);
    const admin = adminClient();
    if (!admin) return json({ error: "Sandbox payment setup is incomplete." }, 503);
    const { data, error } = await admin.from("billing_payments").select("id,authority,amount_rial,status").eq("id", body.order).eq("user_id", auth.user.id).eq("mode", "sandbox").maybeSingle();
    if (error || !data) return json({ error: "Order not found." }, 404);
    const result = await verifyPayment(admin, data);
    if (result.result !== "paid") return json({ error: "The sandbox has not confirmed this payment." }, 409);
    return json({ verified: true });
  } catch { return json({ error: "Could not verify the sandbox payment. Please retry." }, 502); }
}
