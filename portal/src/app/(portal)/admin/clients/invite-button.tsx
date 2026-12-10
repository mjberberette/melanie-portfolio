"use client";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import type { ClientInvite } from "@/lib/types";
import { sendClientInvite, type FormState } from "../actions";

/** Sends or resends the invitation. Hidden once the client has signed in. */
export function InviteClientButton({
  id,
  invite,
  hasEmail,
  compact = false,
}: {
  id: string;
  invite: ClientInvite;
  hasEmail: boolean;
  compact?: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(sendClientInvite, { status: "idle" });
  if (!hasEmail) {
    return compact ? <span className="text-bone-faint">No email</span> : null;
  }
  if (invite === "joined") {
    return compact ? <span className="text-bone-faint">Signed in</span> : null;
  }

  const label = invite === "invited" ? "Resend invitation" : "Send invitation";
  return (
    <form action={action} className={compact ? "inline" : "flex flex-wrap items-center gap-3"}>
      <input type="hidden" name="id" value={id} />
      {compact ? (
        <span className="inline-flex items-center gap-2">
          <button type="submit" className="text-sm underline-offset-4 hover:underline">
            {label}
          </button>
          {state.status === "error" && <span className="text-vermilion-soft">{state.message}</span>}
        </span>
      ) : (
        <SubmitButton pendingLabel="Sending…" variant="outline">
          <Mail className="size-4" aria-hidden /> {label}
        </SubmitButton>
      )}
      {!compact && <FormMessage state={state} />}
    </form>
  );
}
