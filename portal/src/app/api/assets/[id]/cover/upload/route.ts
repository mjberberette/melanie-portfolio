import { type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { COVER_VIDEO_MAX_BYTES, COVER_VIDEO_MAX_LABEL, isCoverVideoName, sniffVideoType } from "@/lib/cover";
import { isUuid } from "@/lib/contracts";
import { getStore } from "@/lib/store";

/** Receives an original cover video when the store has no external storage
 *  (demo mode). In production the browser uploads straight to storage, so the
 *  file is never re-encoded and never hits the platform's body cap. Admin only. */
export async function PUT(request: NextRequest, { params }: RouteContext<"/api/assets/[id]/cover/upload">) {
  const { id } = await params;
  const profile = await getSession();
  if (!profile) return json(401, "Unauthorized");
  if (profile.role !== "admin") return json(403, "Forbidden");
  if (!isUuid(id)) return json(400, "Invalid collection");

  const objectName = request.nextUrl.searchParams.get("name") ?? "";
  if (!isCoverVideoName(objectName)) return json(400, "That cover couldn't be saved.");

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > COVER_VIDEO_MAX_BYTES) return json(413, `Cover videos need to be under ${COVER_VIDEO_MAX_LABEL}.`);

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) return json(400, "Empty upload");
  if (bytes.byteLength > COVER_VIDEO_MAX_BYTES) return json(413, `Cover videos need to be under ${COVER_VIDEO_MAX_LABEL}.`);

  const expected = objectName.endsWith(".webm") ? "video/webm" : "video/mp4";
  if (sniffVideoType(bytes.subarray(0, 256)) !== expected) {
    return json(400, "Use an MP4 or WebM video. The file is saved exactly as you upload it.");
  }

  await getStore().stageAssetCoverUpload(id, objectName, { bytes, contentType: expected });
  return Response.json({ Key: `assets/${id}/${objectName}` });
}

function json(status: number, message: string) {
  return Response.json({ statusCode: String(status), error: message, message }, { status });
}
