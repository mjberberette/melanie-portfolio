"use client";

import { startTransition, useState } from "react";
import { FileUp, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormMessage } from "@/components/form-bits";
import { NativeSelect } from "@/components/native-select";
import { formatBytes } from "@/lib/contracts";
import { ASSET_KIND_LABELS, ASSET_KINDS, ASSET_MAX_BYTES, ASSET_MAX_LABEL } from "@/lib/types";
import { createAssetUpload, publishAsset, type FormState } from "../../actions";

interface Props {
  clients: { id: string; label: string }[];
  projects: { id: string; clientId: string; name: string }[];
}

type Phase = { kind: "idle" } | { kind: "uploading"; percent: number } | { kind: "saving" };

const IDLE: FormState = { status: "idle" };

export function UploadAssetForm({ clients, projects }: Props) {
  const [state, setState] = useState<FormState>(IDLE);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [clientId, setClientId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const clientProjects = projects.filter((p) => p.clientId === clientId);
  const busy = phase.kind !== "idle";

  const fail = (message: string) => {
    setState({ status: "error", message });
    setPhase({ kind: "idle" });
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const chosen = formData.get("file");
    formData.delete("file");

    if (!(chosen instanceof File) || chosen.size === 0) return fail("Choose the file to share.");
    if (chosen.size > ASSET_MAX_BYTES) return fail(`That file is ${formatBytes(chosen.size)}. The limit is ${ASSET_MAX_LABEL}.`);

    setState(IDLE);
    setPhase({ kind: "uploading", percent: 0 });
    try {
      const contentType = chosen.type || "application/octet-stream";
      const ticket = await createAssetUpload(contentType);
      if (ticket.status === "error") return fail(ticket.message);
      await putFile(ticket.url, ticket.headers, chosen, (percent) => setPhase({ kind: "uploading", percent }));

      setPhase({ kind: "saving" });
      formData.set("uploadId", ticket.id);
      formData.set("fileName", chosen.name);
      formData.set("contentType", contentType);
      formData.set("byteSize", String(chosen.size));
      startTransition(async () => {
        const result = await publishAsset(IDLE, formData).catch(
          (): FormState => ({ status: "error", message: "The collection couldn't be saved. Please try again." }),
        );
        if (result?.status === "error") fail(result.message ?? "Something went wrong.");
      });
    } catch (e) {
      fail(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="surface space-y-5 p-6">
      <Field label="Client" htmlFor="clientId">
        <NativeSelect id="clientId" name="clientId" required value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="" disabled>
            Choose a client
          </option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Project (optional)" htmlFor="projectId">
        <NativeSelect id="projectId" name="projectId" defaultValue="" disabled={!clientId}>
          <option value="">{clientId ? "No specific project" : "Choose a client first"}</option>
          {clientProjects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Collection" htmlFor="kind">
        <NativeSelect id="kind" name="kind" defaultValue="logo">
          {ASSET_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {ASSET_KIND_LABELS[kind]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Title" htmlFor="title">
        <Input id="title" name="title" required placeholder="e.g. Logo suite" className="bg-ink-raised" />
      </Field>
      <Field label="What's inside" htmlFor="formats" hint="A short line under the title, such as SVG, PNG, EPS, PDF.">
        <Input id="formats" name="formats" placeholder="SVG, PNG, EPS, PDF" className="bg-ink-raised" />
      </Field>
      <Field label="File" htmlFor="file" hint={`One file per collection, up to ${ASSET_MAX_LABEL}. Zip a set of files to share them together.`}>
        <label
          htmlFor="file"
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-input bg-ink-raised/60 px-4 py-4 text-sm text-bone-dim transition-colors hover:border-bone/40 hover:text-bone"
        >
          <FileUp className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{file ? file.name : "Choose a file…"}</span>
          {file && <span className="shrink-0 text-xs tabular-nums text-bone-faint">{formatBytes(file.size)}</span>}
          <input id="file" name="file" type="file" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
      </Field>
      <FormMessage state={state} />
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {phase.kind === "uploading" ? `Uploading… ${phase.percent}%` : "Saving…"}
          </>
        ) : (
          <>
            <Upload className="size-4" aria-hidden /> Share with client
          </>
        )}
      </Button>
    </form>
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
