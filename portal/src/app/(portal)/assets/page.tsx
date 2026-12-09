import type { Metadata } from "next";
import Link from "next/link";
import { FolderPlus } from "lucide-react";
import { AssetCard } from "@/components/asset-card";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { AssetCoverForm } from "@/components/asset-cover-form";
import { deleteAsset } from "../admin/actions";

export const metadata: Metadata = { title: "Brand assets" };

export default async function AssetsPage() {
  const profile = await requireSession();
  const store = getStore();
  const isAdmin = profile.role === "admin";
  const [assets, projects, profiles] = await Promise.all([
    store.listAssets(isAdmin ? undefined : profile.id),
    store.listProjects(isAdmin ? undefined : profile.id),
    isAdmin ? store.listProfiles() : Promise.resolve([]),
  ]);
  const projectName = (id: string | null) => projects.find((p) => p.id === id)?.name ?? null;
  const clientName = (id: string) => profiles.find((p) => p.id === id)?.fullName;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={`${assets.length} ${assets.length === 1 ? "collection" : "collections"}`}
        title="Brand assets"
        description={
          isAdmin
            ? "Logos, colour, type, and the finished files. Covers look best at 1200 × 600. A video should be an MP4 or WebM — it's saved exactly as you upload it, up to 50 MB, and plays muted on a loop."
            : "Logos, colour, type, and the finished files — everything you need to use the brand, ready to download."
        }
        actions={
          isAdmin ? (
            <Button nativeButton={false} render={<Link href="/admin/assets/new" />}>
              <FolderPlus className="size-4" aria-hidden /> Add a collection
            </Button>
          ) : undefined
        }
      />

      {assets.length === 0 ? (
        <div className="surface-empty p-10 text-center">
          <p className="display text-2xl">Nothing here yet</p>
          <p className="mt-2 text-sm text-bone-dim">When logos, guidelines, and export files are ready, they'll show up here to download.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {assets.map((asset) => (
            <li key={asset.id} className="flex flex-col gap-2">
              <AssetCard asset={asset} projectName={projectName(asset.projectId)} />
              {isAdmin && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-bone-faint">
                  <span>{clientName(asset.clientId) ?? "Client"}</span>
                  <div className="flex items-center gap-3">
                    <AssetCoverForm id={asset.id} hasCover={asset.hasCover} />
                    <form action={deleteAsset}>
                      <input type="hidden" name="id" value={asset.id} />
                      <button type="submit" className="underline-offset-4 hover:text-bone hover:underline">
                        Remove
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
