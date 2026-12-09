import type { Metadata } from "next";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/auth";
import { invoiceBalance, invoiceStanding, invoiceTotals, STANDING_LABELS } from "@/lib/billing";
import { formatDate, formatMoney } from "@/lib/format";
import { getStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { recordPayment, voidInvoice } from "../admin/actions";

export const metadata: Metadata = { title: "Invoices" };

const tone: Record<string, string> = {
  paid: "text-success",
  partial: "text-warning",
  open: "text-vermilion-soft",
  void: "text-bone-faint",
};

export default async function InvoicesPage() {
  const profile = await requireSession();
  const store = getStore();
  const isAdmin = profile.role === "admin";
  const [invoices, projects, profiles] = await Promise.all([
    store.listInvoices(isAdmin ? undefined : profile.id),
    store.listProjects(isAdmin ? undefined : profile.id),
    isAdmin ? store.listProfiles() : Promise.resolve([]),
  ]);
  const totals = invoiceTotals(invoices);
  const projectName = (id: string | null) => projects.find((p) => p.id === id)?.name ?? null;
  const clientName = (id: string) => profiles.find((p) => p.id === id)?.fullName;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Invoices"
        title={totals.outstanding > 0 ? `${formatMoney(totals.outstanding)} outstanding` : "You're all settled"}
        description="Every invoice for this work, what has been paid, and what is still due."
        actions={
          isAdmin ? (
            <Button nativeButton={false} render={<Link href="/admin/invoices/new" />}>
              <Receipt className="size-4" aria-hidden /> New invoice
            </Button>
          ) : undefined
        }
      />

      <dl className="grid gap-4 sm:grid-cols-3">
        <Stat label="Paid" value={formatMoney(totals.paid)} />
        <Stat label="Outstanding" value={formatMoney(totals.outstanding)} accent={totals.outstanding > 0} />
        <Stat label="Billed" value={formatMoney(totals.billed)} />
      </dl>

      {invoices.length === 0 ? (
        <div className="surface-empty p-10 text-center">
          <p className="display text-2xl">No invoices yet</p>
          <p className="mt-2 text-sm text-bone-dim">When an invoice is sent, the amount, what's been paid, and what's left will show up here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {invoices.map((invoice) => {
            const standing = invoiceStanding(invoice);
            const balance = invoiceBalance(invoice);
            return (
              <li key={invoice.id} className="surface p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="eyebrow">{invoice.number}</p>
                    <h2 className="mt-2 text-lg">{invoice.title}</h2>
                    <p className="mt-1 text-sm text-bone-dim">
                      {[clientName(invoice.clientId), projectName(invoice.projectId), `Issued ${formatDate(invoice.issuedOn)}`, invoice.dueOn ? `Due ${formatDate(invoice.dueOn)}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {invoice.notes && <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-dim">{invoice.notes}</p>}
                  </div>
                  <div className="shrink-0 sm:text-right">
                    <p className={cn("font-mono text-[0.6875rem] tracking-[0.16em] uppercase", tone[standing])}>{STANDING_LABELS[standing]}</p>
                    <p className="display mt-1 text-3xl">{formatMoney(invoice.amountCents)}</p>
                    <p className="mt-1 text-xs text-bone-faint">
                      {formatMoney(Math.min(invoice.paidCents, invoice.amountCents))} paid
                      {standing !== "void" && balance > 0 ? ` · ${formatMoney(balance)} due` : ""}
                    </p>
                  </div>
                </div>
                {isAdmin && invoice.status !== "void" && (
                  <form action={recordPayment} className="mt-5 flex flex-col gap-2 border-t border-surface-divider pt-4 sm:flex-row sm:items-end">
                    <input type="hidden" name="id" value={invoice.id} />
                    <label className="text-xs text-bone-faint">
                      Amount received
                      <input
                        name="paid"
                        inputMode="decimal"
                        defaultValue={(invoice.paidCents / 100).toFixed(2)}
                        className="mt-1 block h-10 w-36 rounded-lg border border-input bg-ink-raised px-3 text-sm text-bone"
                      />
                    </label>
                    <Button type="submit" variant="outline" size="sm">
                      Record payment
                    </Button>
                    <button formAction={voidInvoice} className="text-xs text-bone-faint underline-offset-4 hover:text-bone hover:underline sm:ml-auto">
                      Withdraw
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="surface p-5">
      <dt className="eyebrow">{label}</dt>
      <dd className={cn("display mt-2 text-3xl", accent && "text-vermilion")}>{value}</dd>
    </div>
  );
}
