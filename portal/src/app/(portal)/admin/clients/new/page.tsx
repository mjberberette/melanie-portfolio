import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { isDemoMode } from "@/lib/store";
import { InviteClientForm } from "./invite-form";

export const metadata: Metadata = { title: "Add client" };

export default async function NewClientPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm text-bone-dim hover:text-bone">
        <ArrowLeft className="size-4" aria-hidden /> Studio admin
      </Link>
      <div>
        <p className="eyebrow">Clients</p>
        <h1 className="display mt-3 text-4xl">Add a client</h1>
        <p className="mt-3 text-sm leading-relaxed text-bone-dim">
          {isDemoMode()
            ? "Name and company are enough to save them. Add an email whenever you have it, then send the invitation. In demo mode no email goes out — once you invite them, they sign in from the login page with that address."
            : "Name and company are enough to save them. Add an email whenever you have it — now or later from their page — and send the invitation after that. The email has a one-time link that signs them in."}
        </p>
      </div>
      <InviteClientForm />
    </div>
  );
}
