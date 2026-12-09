import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { InvoiceForm } from "./invoice-form";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoicePage() {
  await requireAdmin();
  const store = getStore();
  const [profiles, projects] = await Promise.all([store.listProfiles(), store.listProjects()]);
  const clients = profiles.filter((p) => p.role === "client");

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <Link href="/invoices" className="inline-flex items-center gap-1.5 text-sm text-bone-dim hover:text-bone">
        <ArrowLeft className="size-4" aria-hidden /> Invoices
      </Link>
      <div>
        <p className="eyebrow">Invoices</p>
        <h1 className="display mt-3 text-4xl">Add an invoice</h1>
        <p className="mt-3 text-sm leading-relaxed text-bone-dim">
          The client sees the total, what's been paid, and what they still owe. Record later payments from the invoices page.
        </p>
      </div>
      {clients.length === 0 ? (
        <p className="surface-empty p-8 text-center text-sm text-bone-dim">Invite a client first.</p>
      ) : (
        <InvoiceForm
          clients={clients.map((c) => ({ id: c.id, label: `${c.fullName}${c.company ? ` — ${c.company}` : ""}` }))}
          projects={projects.map((p) => ({ id: p.id, clientId: p.clientId, name: p.name }))}
        />
      )}
    </div>
  );
}
