import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ProfileSections } from "@/app/(portal)/profile/profile-sections";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getStore, isDemoMode } from "@/lib/store";
import { InviteClientButton } from "../invite-button";

export async function generateMetadata({ params }: PageProps<"/admin/clients/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = await getStore().getProfile(id);
  return { title: p ? `Client · ${p.fullName || p.email}` : "Client" };
}

export default async function ManageClientPage({ params, searchParams }: PageProps<"/admin/clients/[id]">) {
  const me = await requireAdmin();
  const { id } = await params;
  const { invited } = await searchParams;
  const store = getStore();
  const client = await store.getProfile(id);
  if (!client) notFound();
  const [website, invite] = await Promise.all([
    client.role === "client" ? store.getWebsiteDetails(client.id) : Promise.resolve(null),
    client.role === "client" ? store.getClientInvite(client.id) : Promise.resolve("joined" as const),
  ]);
  const inviteCopy = !client.email
    ? "No email address yet. Add one under Sign-in email, then you can send the invitation."
    : invite === "joined"
      ? "They've signed in. A new invitation isn't needed."
      : invite === "invited"
        ? "An invitation has been sent. Send it again anytime if they didn't get it — until they sign in."
        : "No invitation has been sent yet. They can't sign in until you send one.";

  return (
    <div className="space-y-10">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm text-bone-dim hover:text-bone">
        <ArrowLeft className="size-4" aria-hidden /> Studio admin
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-5 items-center rounded-4xl border border-border px-2 font-mono text-[0.625rem] tracking-[0.12em] uppercase">
            {client.role === "admin" ? "Admin" : "Client"}
          </span>
          <span className="eyebrow">
            {client.company ? `${client.company} · ` : ""}
            {client.email ? `${client.email} · ` : "No email yet · "}since {formatDate(client.createdAt)}
          </span>
        </div>
        <h1 className="display mt-4 text-4xl sm:text-5xl">{client.fullName || client.email}</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-bone-dim">
          Everything the client can edit on their own profile page, editable here too. Hosting credentials are shown because you&apos;re signed in as
          admin — treat them accordingly.
        </p>
      </header>

      {invited === "1" && client.role === "client" && (
        <p role="status" className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm">
          Invitation sent.{" "}
          {isDemoMode()
            ? "In demo mode no email goes out — they can sign in with this address from the login page."
            : "They'll receive an email with a link that signs them in."}
        </p>
      )}

      {client.role === "client" && (
        <section className="surface flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="max-w-xl">
            <h2 className="text-sm font-medium">Invitation</h2>
            <p className="mt-1 text-sm text-bone-dim">{inviteCopy}</p>
          </div>
          <InviteClientButton id={client.id} invite={invite} hasEmail={Boolean(client.email)} />
        </section>
      )}

      <ProfileSections profile={client} website={website} pendingEmail={null} demo={isDemoMode()} self={client.id === me.id} admin />
    </div>
  );
}
