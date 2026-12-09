import { Download } from "lucide-react";
import { AssetMark } from "@/components/asset-mark";
import { formatBytes } from "@/lib/contracts";
import type { BrandAsset } from "@/lib/types";

export function AssetCard({ asset, projectName }: { asset: BrandAsset; projectName?: string | null }) {
  return (
    <article className="surface flex flex-col overflow-hidden">
      <div className="flex h-36 items-center justify-center bg-surface-raised text-bone-dim">
        <AssetMark kind={asset.kind} />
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
