import { type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/contracts";
import { ASSET_MAX_BYTES, ASSET_MAX_LABEL } from "@/lib/types";
import { getStore } from "@/lib/store";

/** Receives a brand file when the store has no external storage (demo mode).
 *  In production the browser uploads straight to Supabase Storage. Admin only. */
export async function PUT(request: NextRequest, { params }: RouteContext<"/api/assets/upload/[id]">) {
  const { id } = await params;
  const profile = await getSession();
  if (!profile) return json(401, "Unauthorized");
  if (profile.role !== "admin") return json(403, "Forbidden");
  if (!isUuid(id)) return json(400, "Invalid upload id");

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > ASSET_MAX_BYTES) return json(413, `The object exceeded the maximum allowed size (${ASSET_MAX_LABEL})`);

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) return json(400, "Empty upload");
  if (bytes.byteLength > ASSET_MAX_BYTES) return json(413, `The object exceeded the maximum allowed size (${ASSET_MAX_LABEL})`);

  const contentType = request.headers.get("content-type") || "application/octet-stream";
  await getStore().putAssetUpload(id, bytes, contentType);
  return Response.json({ Key: `assets/${id}/file` });
}

function json(status: number, message: string) {
  return Response.json({ statusCode: String(status), error: message, message }, { status });
}
