"use client";

import { useActionState, useState } from "react";
import { Receipt } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";
import { NativeSelect } from "@/components/native-select";
import { todayISO } from "@/lib/format";
import { createInvoice, type FormState } from "../../actions";

interface Props {
  clients: { id: string; label: string }[];
  projects: { id: string; clientId: string; name: string }[];
}

export function InvoiceForm({ clients, projects }: Props) {
  const [state, action] = useActionState<FormState, FormData>(createInvoice, { status: "idle" });
  const [clientId, setClientId] = useState("");
  const clientProjects = projects.filter((p) => p.clientId === clientId);

  return (
    <form action={action} className="surface space-y-5 p-6">
      <Field label="Client" htmlFor="clientId">
        <NativeSelect id="clientId" name="clientId" required value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="" disabled>
            Choose a client
          </option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Project (optional)" htmlFor="projectId">
        <NativeSelect id="projectId" name="projectId" defaultValue="" disabled={!clientId}>
          <option value="">{clientId ? "No specific project" : "Choose a client first"}</option>
          {clientProjects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Invoice number" htmlFor="number">
          <Input id="number" name="number" required placeholder="INV-1071" className="bg-ink-raised" />
        </Field>
        <Field label="Total" htmlFor="amount" hint="US dollars.">
          <Input id="amount" name="amount" required inputMode="decimal" placeholder="17000" className="bg-ink-raised" />
        </Field>
      </div>
      <Field label="What it's for" htmlFor="title">
        <Input id="title" name="title" required placeholder="Phase 2 — 50% on signature" className="bg-ink-raised" />
      </Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Issued" htmlFor="issuedOn">
          <Input id="issuedOn" name="issuedOn" type="date" required defaultValue={todayISO()} className="bg-ink-raised" />
        </Field>
        <Field label="Due" htmlFor="dueOn">
          <Input id="dueOn" name="dueOn" type="date" className="bg-ink-raised" />
        </Field>
        <Field label="Already paid" htmlFor="paid" hint="Leave 0 if nothing has come in yet.">
          <Input id="paid" name="paid" inputMode="decimal" defaultValue="0" className="bg-ink-raised" />
        </Field>
      </div>
      <Field label="Note" htmlFor="notes" hint="Shown to the client under the invoice.">
        <Textarea id="notes" name="notes" rows={3} className="bg-ink-raised" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving…" className="w-full">
        <Receipt className="size-4" aria-hidden /> Send to the portal
      </SubmitButton>
    </form>
  );
}
