import { type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { getStore } from "@/lib/store";

/** Streams a brand file to its owner or an admin. Production redirects to a
 *  short-lived storage URL so large kits aren't buffered by the function. */
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/assets/[id]">) {
  const { id } = await params;
  const profile = await getSession();
  if (!profile) return new Response("Unauthorized", { status: 401 });

  const store = getStore();
  const asset = await store.getAsset(id);
  if (!asset || (profile.role !== "admin" && asset.clientId !== profile.id)) {
    return new Response("Not found", { status: 404 });
  }

  const opened = await store.openAsset(id);
  if (!opened) return new Response("File missing", { status: 404 });
  if ("url" in opened) return Response.redirect(opened.url);

  const filename = opened.fileName.replace(/["\r\n]/g, "");
  return new Response(Buffer.from(opened.bytes), {
    headers: {
      "Content-Type": opened.contentType || "application/octet-stream",
      "Content-Length": String(opened.bytes.byteLength),
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
