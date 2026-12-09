import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { UploadAssetForm } from "./upload-form";

export const metadata: Metadata = { title: "Add brand assets" };

export default async function NewAssetPage() {
  await requireAdmin();
  const store = getStore();
  const [profiles, projects] = await Promise.all([store.listProfiles(), store.listProjects()]);
  const clients = profiles.filter((p) => p.role === "client");

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <Link href="/assets" className="inline-flex items-center gap-1.5 text-sm text-bone-dim hover:text-bone">
        <ArrowLeft className="size-4" aria-hidden /> Brand assets
      </Link>
      <div>
        <p className="eyebrow">Brand assets</p>
        <h1 className="display mt-3 text-4xl">Share a collection</h1>
        <p className="mt-3 text-sm leading-relaxed text-bone-dim">
          Each card on the client's page is one file — a logo pack, a palette, guidelines, or a zip of the whole kit.
        </p>
      </div>
      {clients.length === 0 ? (
        <p className="surface-empty p-8 text-center text-sm text-bone-dim">Invite a client first.</p>
      ) : (
        <UploadAssetForm
          clients={clients.map((c) => ({ id: c.id, label: `${c.fullName}${c.company ? ` — ${c.company}` : ""}` }))}
          projects={projects.map((p) => ({ id: p.id, clientId: p.clientId, name: p.name }))}
        />
      )}
    </div>
  );
}
