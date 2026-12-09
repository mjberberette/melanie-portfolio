import { type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { getStore } from "@/lib/store";

/** Streams a collection's cover to the client who owns it, or an admin.
 *  Videos are the original upload: this route does not transcode them. */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/assets/[id]/cover">) {
  const { id } = await params;
  const profile = await getSession();
  if (!profile) return new Response("Unauthorized", { status: 401 });

  const store = getStore();
  const asset = await store.getAsset(id);
  if (!asset || !asset.hasCover || (profile.role !== "admin" && asset.clientId !== profile.id)) {
    return new Response("Not found", { status: 404 });
  }

  const file = await store.openAssetCover(id);
  if (!file) return new Response("Not found", { status: 404 });
  if ("url" in file) {
    return new Response(null, {
      status: 302,
      headers: { Location: file.url, "Cache-Control": "private, no-store" },
    });
  }

  const headers = {
    "Content-Type": file.contentType,
    "Cache-Control": "private, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };

  const range = file.contentType.startsWith("video/") ? request.headers.get("range") : null;
  const match = range ? /^bytes=(\d+)-(\d*)$/.exec(range) : null;
  if (match) {
    const size = file.bytes.byteLength;
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const slice = file.bytes.subarray(start, end + 1);
    return new Response(Buffer.from(slice), {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Content-Length": String(slice.byteLength),
      },
    });
  }

  return new Response(Buffer.from(file.bytes), {
    headers: { ...headers, "Content-Length": String(file.bytes.byteLength) },
  });
}
