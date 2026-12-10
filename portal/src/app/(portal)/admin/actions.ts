"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { AVATAR_MAX_BYTES, isAvatarType, sniffImageType } from "@/lib/avatar";
import { COVER_VIDEO_MAX_LABEL, coverVideoExt, isCoverVideoName } from "@/lib/cover";
import { CONTRACT_PDF_MAX_BYTES, CONTRACT_PDF_MAX_LABEL, isUuid, looksLikePdf } from "@/lib/contracts";
import { dollarsToCents } from "@/lib/format";
import { getStore } from "@/lib/store";
import { ASSET_KINDS, ASSET_MAX_BYTES, ASSET_MAX_LABEL, PHASES, PROJECT_STATUSES, UPDATE_KINDS } from "@/lib/types";

export interface FormState {
  status: "idle" | "error" | "ok";
  message?: string;
}

const optional = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => (s === "" ? null : s));
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");
const optionalDate = z
  .string()
  .trim()
  .transform((s) => (s === "" ? null : s))
  .pipe(isoDate.nullable());

function firstIssue(e: z.ZodError): FormState {
  return { status: "error", message: e.issues[0]?.message ?? "Check the form and try again." };
}
function failed(e: unknown): FormState {
  return { status: "error", message: e instanceof Error ? e.message : "Something went wrong." };
}

/* Clients ------------------------------------------------------------- */

const clientSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the client's name."),
  email: z
    .string()
    .trim()
    .transform((s) => (s === "" ? null : s.toLowerCase()))
    .refine((s) => s === null || z.string().email().safeParse(s).success, "Enter a valid email address."),
  company: optional(120),
});

export async function inviteClient(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const sendInvite = formData.get("sendInvite") === "1";
  if (sendInvite && !parsed.data.email) {
    return { status: "error", message: "Add an email address to send the invitation now, or leave that box off and add the address later." };
  }
  let id: string;
  try {
    id = (await getStore().createClient(parsed.data, { sendInvite })).id;
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/admin");
  redirect(sendInvite ? `/admin/clients/${id}?invited=1` : `/admin/clients/${id}`);
}

/** Emails an invitation to a client who was saved earlier, or sends it again. */
export async function sendClientInvite(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return { status: "error", message: "That client couldn't be found." };
  try {
    await getStore().sendClientInvite(id);
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${id}`);
  return { status: "ok", message: "Invitation sent." };
}

/* Projects ------------------------------------------------------------ */

const projectSchema = z.object({
  clientId: z.string().min(1, "Choose a client."),
  name: z.string().trim().min(2, "Give the project a name."),
  summary: z.string().trim().max(2000).default(""),
  phase: z.enum(PHASES),
  status: z.enum(PROJECT_STATUSES),
  startDate: isoDate,
  targetLaunch: optionalDate,
  nextStep: optional(600),
});

export async function createProject(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = projectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  let id: string;
  try {
    id = (await getStore().createProject(parsed.data)).id;
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/", "layout");
  redirect(`/admin/projects/${id}`);
}

const projectPatchSchema = projectSchema.omit({ clientId: true, startDate: true });

export async function updateProject(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const parsed = projectPatchSchema.safeParse(Object.fromEntries(formData));
  if (!id || !parsed.success) return parsed.success ? { status: "error", message: "Missing project." } : firstIssue(parsed.error);
  try {
    await getStore().updateProject(id, parsed.data);
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/", "layout");
  return { status: "ok", message: "Project saved." };
}

export async function moveProject(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const clientId = String(formData.get("clientId") ?? "");
  if (!isUuid(id) || !isUuid(clientId)) return { status: "error", message: "Choose a client." };
  try {
    const project = await getStore().getProject(id);
    if (!project) return { status: "error", message: "That project couldn't be found." };
    if (project.clientId === clientId) return { status: "ok", message: "This project is already with that client." };
    await getStore().moveProject(id, clientId);
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/", "layout");
  return { status: "ok", message: "Project moved. Agreements, brand files, and invoices for this project moved with it." };
}

export async function addMilestone(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({ projectId: z.string().min(1), title: z.string().trim().min(2, "Name the milestone."), dueDate: optionalDate })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  try {
    await getStore().addMilestone(parsed.data.projectId, parsed.data.title, parsed.data.dueDate);
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/", "layout");
  return { status: "ok" };
}

export async function toggleMilestone(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const complete = formData.get("complete") === "1";
  if (id) await getStore().setMilestoneComplete(id, complete);
  revalidatePath("/", "layout");
}

export async function deleteMilestone(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id) await getStore().deleteMilestone(id);
  revalidatePath("/", "layout");
}

export async function postUpdate(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({
      projectId: z.string().min(1),
      kind: z.enum(UPDATE_KINDS),
      title: z.string().trim().min(2, "Give the update a title."),
      body: z.string().trim().min(1, "Write a short note for the client."),
      linkUrl: optional(500).pipe(z.string().url("Enter a full URL, including https://").nullable()),
      linkLabel: optional(80),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const { projectId, ...input } = parsed.data;
  try {
    await getStore().addUpdate(projectId, input);
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/", "layout");
  return { status: "ok", message: "Update posted." };
}

/* Agreements ---------------------------------------------------------- */

export type UploadTicket =
  | { status: "ok"; id: string; url: string; headers: Record<string, string> }
  | { status: "error"; message: string };

/** Step 1 of sending an agreement: reserve an id and tell the browser where
 *  to PUT the PDF. The file goes straight to storage rather than through a
 *  server action because Vercel rejects request bodies over 4.5 MB before
 *  the function even runs. */
export async function createContractUpload(): Promise<UploadTicket> {
  await requireAdmin();
  const id = randomUUID();
  try {
    const target = await getStore().createContractUploadUrl(id);
    return target
      ? { status: "ok", id, ...target }
      : { status: "ok", id, url: `/api/contracts/upload/${id}`, headers: { "Content-Type": "application/pdf" } };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "Could not prepare the upload." };
  }
}

/** Step 2: once the PDF is in place, validate the stored bytes and record the
 *  agreement. Runs the same checks the old single-step upload did. */
export async function sendContract(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({
      clientId: z.string().min(1, "Choose a client."),
      projectId: optional(64),
      title: z.string().trim().min(2, "Give the agreement a title."),
      description: optional(600),
      uploadId: z.string().refine(isUuid, "The PDF didn't finish uploading. Please try again."),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const { uploadId, ...fields } = parsed.data;

  const store = getStore();
  let id: string;
  try {
    const pdf = await store.readContractUpload(uploadId);
    if (!pdf) return { status: "error", message: "The PDF didn't finish uploading. Please try again." };
    const problem =
      pdf.byteLength === 0 ? "The uploaded file is empty."
      : pdf.byteLength > CONTRACT_PDF_MAX_BYTES ? `PDFs need to be under ${CONTRACT_PDF_MAX_LABEL}.`
      : !looksLikePdf(pdf) ? "That file doesn't look like a PDF."
      : null;
    if (problem) {
      await store.discardContractUpload(uploadId);
      return { status: "error", message: problem };
    }
    id = (await store.createContract({ id: uploadId, ...fields, pdf })).id;
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/", "layout");
  redirect(`/contracts/${id}`);
}

export async function voidContract(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id) await getStore().voidContract(id);
  revalidatePath("/", "layout");
}

/* Brand assets -------------------------------------------------------- */

export async function createAssetUpload(contentType: string): Promise<UploadTicket> {
  await requireAdmin();
  const id = randomUUID();
  const type = contentType || "application/octet-stream";
  try {
    const target = await getStore().createAssetUploadUrl(id, type);
    return target
      ? { status: "ok", id, ...target }
      : { status: "ok", id, url: `/api/assets/upload/${id}`, headers: { "Content-Type": type } };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "Could not prepare the upload." };
  }
}

export async function publishAsset(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({
      clientId: z.string().min(1, "Choose a client."),
      projectId: optional(64),
      kind: z.enum(ASSET_KINDS),
      title: z.string().trim().min(2, "Give the collection a name."),
      formats: z.string().trim().max(120).default(""),
      uploadId: z.string().refine(isUuid, "The file didn't finish uploading. Please try again."),
      fileName: z.string().trim().min(1).max(180),
      contentType: z.string().trim().min(1).max(120),
      byteSize: z.coerce.number().int().positive(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  if (parsed.data.byteSize > ASSET_MAX_BYTES) {
    return { status: "error", message: `Files need to be under ${ASSET_MAX_LABEL}.` };
  }

  const store = getStore();
  try {
    const uploaded = await store.confirmAssetUpload(parsed.data.uploadId);
    if (!uploaded) return { status: "error", message: "The file didn't finish uploading. Please try again." };
    if (uploaded.byteSize > ASSET_MAX_BYTES) {
      await store.discardAssetUpload(parsed.data.uploadId);
      return { status: "error", message: `Files need to be under ${ASSET_MAX_LABEL}.` };
    }
    await store.createAsset({
      id: parsed.data.uploadId,
      clientId: parsed.data.clientId,
      projectId: parsed.data.projectId,
      kind: parsed.data.kind,
      title: parsed.data.title,
      formats: parsed.data.formats,
      fileName: parsed.data.fileName,
      contentType: parsed.data.contentType,
      byteSize: uploaded.byteSize || parsed.data.byteSize,
    });
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/assets");
  redirect("/assets");
}

export async function deleteAsset(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id) await getStore().deleteAsset(id);
  revalidatePath("/assets");
}

export type CoverUploadTicket =
  | { status: "ok"; url: string; headers: Record<string, string>; objectName: string }
  | { status: "error"; message: string };

/** Step 1 of a video cover: tell the browser where to PUT the original file.
 *  It never passes through this action, so it is not re-encoded, and it is
 *  not cut off by the platform's request-body cap. */
export async function createAssetCoverUpload(assetId: string, contentType: string): Promise<CoverUploadTicket> {
  await requireAdmin();
  if (!isUuid(assetId)) return { status: "error", message: "That collection couldn't be found." };
  const ext = coverVideoExt(contentType);
  if (!ext) return { status: "error", message: "Use an MP4 or WebM video. It's stored exactly as you upload it." };
  const store = getStore();
  if (!(await store.getAsset(assetId))) return { status: "error", message: "That collection couldn't be found." };
  const objectName = `cover-${Date.now().toString(36)}.${ext}`;
  try {
    const target = await store.createAssetCoverUploadUrl(assetId, objectName, contentType);
    return target
      ? { status: "ok", objectName, ...target }
      : {
          status: "ok",
          objectName,
          url: `/api/assets/${assetId}/cover/upload?name=${objectName}`,
          headers: { "Content-Type": contentType },
        };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "Could not prepare the upload." };
  }
}

/** Step 2: the original video is already in storage. Check it and show it on the card. */
export async function publishAssetCover(assetId: string, objectName: string): Promise<FormState> {
  await requireAdmin();
  if (!isUuid(assetId) || !isCoverVideoName(objectName)) return { status: "error", message: "That cover couldn't be saved." };
  try {
    await getStore().finalizeAssetCover(assetId, objectName);
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/assets");
  return { status: "ok" };
}

/** Replaces the picture at the top of a collection card. Admin only. */
export async function setAssetCover(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const file = formData.get("cover");
  if (!isUuid(id)) return { status: "error", message: "That collection couldn't be found." };
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: "Choose a cover image or video." };
  if (file.type.startsWith("video/")) {
    return { status: "error", message: `Cover videos need to be under ${COVER_VIDEO_MAX_LABEL} and upload on their own. Choose the video again.` };
  }
  if (file.size > AVATAR_MAX_BYTES) return { status: "error", message: "Cover images need to be under 2 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const contentType = sniffImageType(bytes);
  if (!contentType || !isAvatarType(contentType)) return { status: "error", message: "Use a JPEG, PNG, or WebP image." };
  try {
    await getStore().setAssetCover(id, { bytes, contentType });
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/assets");
  return { status: "ok" };
}

export async function removeAssetCover(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id) await getStore().removeAssetCover(id);
  revalidatePath("/assets");
}

/* Invoices ------------------------------------------------------------ */

export async function createInvoice(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const raw = Object.fromEntries(formData);
  const amount = dollarsToCents(String(raw.amount ?? ""));
  const paid = dollarsToCents(String(raw.paid ?? "0"));
  if (amount == null || amount <= 0) return { status: "error", message: "Enter the invoice total." };
  if (paid == null) return { status: "error", message: "Enter how much has already been paid, or 0." };
  const parsed = z
    .object({
      clientId: z.string().min(1, "Choose a client."),
      projectId: optional(64),
      number: z.string().trim().min(2, "Give the invoice a number.").max(40),
      title: z.string().trim().min(2, "Describe what this invoice covers."),
      issuedOn: isoDate,
      dueOn: optionalDate,
      notes: optional(600),
    })
    .safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  try {
    await getStore().createInvoice({ ...parsed.data, amountCents: amount, paidCents: Math.min(paid, amount) });
  } catch (e) {
    return failed(e);
  }
  revalidatePath("/invoices");
  redirect("/invoices");
}

export async function recordPayment(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const paid = dollarsToCents(String(formData.get("paid") ?? ""));
  if (!id || paid == null) return;
  await getStore().setInvoicePaid(id, paid);
  revalidatePath("/invoices");
}

export async function voidInvoice(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id) await getStore().voidInvoice(id);
  revalidatePath("/invoices");
}
