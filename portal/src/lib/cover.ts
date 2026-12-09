/** Cover photos stay small. Cover videos are the original file — the portal
 *  never transcodes them — so they share the brand-file cap of the storage
 *  bucket. Browsers can play MP4 and WebM in the card; a ProRes or raw
 *  master will not. */
export const COVER_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const COVER_VIDEO_MAX_LABEL = "50 MB";

const VIDEO_EXT: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };

export function coverVideoExt(type: string): string | null {
  return VIDEO_EXT[type] ?? null;
}

/** `cover-<base36>.mp4` or `.webm`, the object name under an asset folder. */
export function isCoverVideoName(name: string): boolean {
  return /^cover-[a-z0-9]+\.(mp4|webm)$/.test(name);
}

/** Image or video from the stored object name. Older image covers have no
 *  extension and are treated as pictures. */
export function coverKindFromName(name: string | null): "image" | "video" | null {
  if (!name) return null;
  if (name.endsWith(".mp4") || name.endsWith(".webm")) return "video";
  return "image";
}

/** Identifies a browser-playable video by its first bytes. QuickTime (`.mov`)
 *  and Matroska are rejected so the card is not given a file it cannot play. */
export function sniffVideoType(b: Uint8Array): "video/mp4" | "video/webm" | null {
  if (b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (brand === "qt  " || brand.startsWith("hei") || brand === "M4A " || brand === "M4B ") return null;
    return "video/mp4";
  }
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) {
    const head = new TextDecoder("latin1").decode(b.subarray(0, Math.min(b.length, 256)));
    if (head.includes("webm")) return "video/webm";
  }
  return null;
}
