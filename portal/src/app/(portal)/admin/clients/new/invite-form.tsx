"use client";

import { useActionState, useState } from "react";
import { UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";
import { inviteClient, type FormState } from "../../actions";

export function InviteClientForm() {
  const [state, action] = useActionState<FormState, FormData>(inviteClient, { status: "idle" });
  const [email, setEmail] = useState("");
  const canInvite = email.trim().length > 0;
  return (
    <form action={action} className="surface space-y-5 p-6">
      <Field label="Full name" htmlFor="fullName">
        <Input id="fullName" name="fullName" required autoComplete="off" className="bg-ink-raised" />
      </Field>
      <Field label="Email" htmlFor="email" hint="Optional. Add it now or later from their page. They can't be invited until there's an address.">
        <Input
          id="email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="off"
          className="bg-ink-raised"
        />
      </Field>
      <Field label="Company" htmlFor="company">
        <Input id="company" name="company" autoComplete="off" className="bg-ink-raised" />
      </Field>
      <label className={`flex items-start gap-2 text-sm ${canInvite ? "text-bone-dim" : "text-bone-faint"}`}>
        <input type="checkbox" name="sendInvite" value="1" disabled={!canInvite} className="mt-0.5 size-3.5 accent-vermilion" />
        <span>Send the invitation email now. Leave this off to invite them later, once they have an address.</span>
      </label>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving…" className="w-full">
        <UserPlus className="size-4" aria-hidden /> Save client
      </SubmitButton>
    </form>
  );
}
