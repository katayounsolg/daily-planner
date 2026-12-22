// Display price only; the payment adapter is intentionally sandbox-only.
export const PRO_PRICE_RIAL = 490_000;
export const PRO_PRICE_TOMAN = PRO_PRICE_RIAL / 10;
export const PRO_DAYS = 30;
export type PaymentStatus = "initiated" | "pending" | "paid" | "cancelled" | "failed";
export type Payment = {
  id: string;
  amount_rial: number;
  status: PaymentStatus;
  ref_id: string | null;
  created_at: string;
  paid_at: string | null;
  expires_at: string | null;
};
export type BillingStatus = {
  active: boolean;
  expiresAt: string | null;
  ready: boolean;
  payments: Payment[];
};
export const formatToman = (rial: number) => (rial / 10).toLocaleString("en-US") + " toman";
