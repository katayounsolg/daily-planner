import { NextResponse } from "next/server";
import { adminClient, validAuthority, validOrder, verifyPayment } from "@/lib/billing/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const order = url.searchParams.get("order"), authority = url.searchParams.get("Authority"), status = url.searchParams.get("Status");
  const redirect = (result: string) => {
    const target = new URL("/pro", url.origin);
    if (validOrder(order)) target.searchParams.set("order", order);
    target.searchParams.set("result", result);
    return NextResponse.redirect(target, { status: 303, headers: { "Cache-Control": "no-store" } });
  };
  if (!validOrder(order) || !validAuthority(authority) || !["OK","NOK"].includes(status ?? "")) return redirect("invalid");
  try {
    const admin = adminClient();
    if (!admin) return redirect("retry");
    const { data, error } = await admin.from("billing_payments").select("id,authority,amount_rial,status").eq("id", order).eq("authority", authority).eq("mode", "sandbox").maybeSingle();
    if (error || !data) return redirect("invalid");
    if (data.status === "paid") return redirect("verified");
    if (status === "NOK") {
      await admin.from("billing_payments").update({ status: "cancelled" }).eq("id", order).eq("status", "pending");
      return redirect("cancelled");
    }
    const result = await verifyPayment(admin, data);
    return redirect(result.result === "paid" ? "verified" : "retry");
  } catch { return redirect("retry"); }
}
