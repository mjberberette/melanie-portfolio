"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { removeAssetCover, setAssetCover, createAssetCoverUpload, publishAssetCover, type FormState } from "@/app/(portal)/admin/actions";
import { AVATAR_MAX_BYTES } from "@/lib/avatar";
import { COVER_VIDEO_MAX_BYTES, COVER_VIDEO_MAX_LABEL, sniffVideoType } from "@/lib/cover";
import { sniffImageType } from "@/lib/avatar";

/** Admin-only control for the picture or video at the top of a collection card.
 *  The frame is 2:1. A 1200 × 600 image fills it. A video is stored byte for
 *  byte — MP4 or WebM, up to 50 MB — and plays muted on a loop. */
export function AssetCoverForm({ id, hasCover }: { id: string; hasCover: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(setAssetCover, { status: "idle" });
  const [localError, setLocalError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function pick(file: File, field: HTMLInputElement) {
    setLocalError(null);
    const head = new Uint8Array(await file.slice(0, 256).arrayBuffer());
    const videoType = sniffVideoType(head);
    if (videoType) {
      field.value = "";
      await uploadVideo(file, videoType);
      return;
    }
    if (sniffImageType(head)) {
      if (file.size > AVATAR_MAX_BYTES) {
        field.value = "";
        setLocalError("Cover images need to be under 2 MB.");
        return;
      }
      field.form?.requestSubmit();
      return;
    }
    field.value = "";
    setLocalError("Use a JPEG, PNG, or WebP image, or an MP4 or WebM video. Videos are saved exactly as you upload them.");
  }

  async function uploadVideo(file: File, contentType: "video/mp4" | "video/webm") {
    if (file.size > COVER_VIDEO_MAX_BYTES) {
      setLocalError(`Cover videos need to be under ${COVER_VIDEO_MAX_LABEL}. Export a shorter clip — the file is saved as-is.`);
      return;
    }
    setPending("Uploading… 0%");
    try {
      const ticket = await createAssetCoverUpload(id, contentType);
      if (ticket.status === "error") {
        setLocalError(ticket.message);
        return;
      }
      await putFile(ticket.url, ticket.headers, file, (percent) => setPending(`Uploading… ${percent}%`));
      const result = await publishAssetCover(id, ticket.objectName);
      if (result.status === "error") {
        setLocalError(result.message ?? "The cover couldn't be saved.");
        return;
      }
      router.refresh();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "The upload was interrupted. Please try again.");
    } finally {
      setPending(null);
    }
  }

  const error = localError ?? (state.status === "error" ? state.message : null);

  return (
    <div className="flex items-center gap-3">
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <input
          ref={input}
          type="file"
          name="cover"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.mp4,.webm"
          className="sr-only"
          disabled={pending !== null}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) void pick(file, e.currentTarget);
          }}
        />
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => input.current?.click()}
          className="underline-offset-4 hover:text-bone hover:underline disabled:opacity-60"
        >
          {pending ?? (hasCover ? "Change cover" : "Add cover")}
        </button>
      </form>
      {hasCover && !pending && (
        <form action={removeAssetCover}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" className="underline-offset-4 hover:text-bone hover:underline">
            Remove cover
          </button>
        </form>
      )}
      {error && <span className="text-vermilion-soft">{error}</span>}
    </div>
  );
}

function putFile(url: string, headers: Record<string, string>, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error("The upload didn't finish. Check the file and try again."));
    };
    xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    xhr.send(file);
  });
}
