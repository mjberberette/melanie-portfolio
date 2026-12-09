import type { Invoice } from "@/lib/types";

export type InvoiceStanding = "paid" | "partial" | "open" | "void";

export const STANDING_LABELS: Record<InvoiceStanding, string> = {
  paid: "Paid",
  partial: "Part paid",
  open: "Due",
  void: "Void",
};

export function invoiceBalance(invoice: Invoice): number {
  return Math.max(0, invoice.amountCents - invoice.paidCents);
}

export function invoiceStanding(invoice: Invoice): InvoiceStanding {
  if (invoice.status === "void") return "void";
  if (invoice.amountCents > 0 && invoice.paidCents >= invoice.amountCents) return "paid";
  if (invoice.paidCents > 0) return "partial";
  return "open";
}

/** Paid and still-owed totals. Void invoices are left out of both. */
export function invoiceTotals(invoices: Invoice[]) {
  const live = invoices.filter((i) => i.status !== "void");
  const paid = live.reduce((sum, i) => sum + Math.min(i.paidCents, i.amountCents), 0);
  const outstanding = live.reduce((sum, i) => sum + invoiceBalance(i), 0);
  return { paid, outstanding, billed: paid + outstanding };
}
