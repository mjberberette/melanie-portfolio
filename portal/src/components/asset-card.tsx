import { Download } from "lucide-react";
import { AssetCover } from "@/components/asset-cover";
import { AssetMark } from "@/components/asset-mark";
import { formatBytes } from "@/lib/contracts";
import type { BrandAsset } from "@/lib/types";

export function AssetCard({ asset, projectName }: { asset: BrandAsset; projectName?: string | null }) {
  return (
    <article className="surface flex flex-col overflow-hidden">
      <div className="relative aspect-[2/1] overflow-hidden bg-surface-raised text-bone-dim">
        {asset.hasCover ? (
          <AssetCover id={asset.id} version={asset.coverVersion ?? "1"} kind={asset.coverKind === "video" ? "video" : "image"} />
        ) : (
          <div className="flex h-full items-center justify-center">
            <AssetMark kind={asset.kind} />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-medium">{asset.title}</h3>
        <p className="mt-1 text-sm text-bone-dim">{asset.formats || formatBytes(asset.byteSize)}</p>
        {projectName && <p className="mt-2 text-xs text-bone-faint">{projectName}</p>}
        <a
          href={`/api/assets/${asset.id}?download=1`}
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-vermilion-soft underline-offset-4 hover:text-bone hover:underline"
        >
          <Download className="size-3.5" aria-hidden /> Download
          <span className="sr-only"> {asset.title}</span>
        </a>
      </div>
    </article>
  );
}
