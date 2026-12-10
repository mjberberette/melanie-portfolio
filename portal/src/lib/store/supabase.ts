import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { COVER_VIDEO_MAX_BYTES, coverKindFromName, isCoverVideoName, sniffVideoType } from "@/lib/cover";
import { joinName, splitName } from "@/lib/format";
import { sha256Hex, stampSignature } from "@/lib/pdf";
import type {
  AvatarFile,
  BrandAsset,
  ClientInvite,
  Contract,
  ContractDetail,
  Conversation,
  ConversationSummary,
  Invoice,
  Message,
  Milestone,
  NewAssetInput,
  NewClientInput,
  NewContractInput,
  NewInvoiceInput,
  NewProjectInput,
  PortalStore,
  Profile,
  Project,
  ProjectDetail,
  ProfilePatch,
  ProjectPatch,
  ProjectUpdate,
  Role,
  SignatureInput,
  WebsiteDetails,
  WebsiteDetailsInput,
  AssetKind,
  InvoiceStatus,
} from "@/lib/types";

/* Row shapes as stored (snake_case) */
type ProfileRow = {
  id: string; email: string | null; full_name: string; first_name: string; last_name: string; phone: string | null;
  company: string | null; role: Profile["role"]; avatar_path: string | null; created_at: string;
};
type WebsiteRow = {
  profile_id: string; current_url: string | null; new_domain: string | null; hosting_provider: string | null;
  hosting_login_url: string | null; hosting_username: string | null; hosting_password_secret_id: string | null;
  hosting_notes: string | null; updated_at: string;
};
type ProjectRow = {
  id: string; client_id: string; name: string; summary: string; status: Project["status"]; phase: Project["phase"];
  start_date: string; target_launch: string | null; next_step: string | null; created_at: string;
};
type MilestoneRow = { id: string; project_id: string; title: string; due_date: string | null; completed_at: string | null; sort_order: number };
type UpdateRow = {
  id: string; project_id: string; kind: ProjectUpdate["kind"]; title: string; body: string;
  link_url: string | null; link_label: string | null; created_at: string;
};
type ContractRow = {
  id: string; client_id: string; project_id: string | null; title: string; description: string | null; status: Contract["status"];
  document_sha256: string; sent_at: string; signed_at: string | null; signer_name: string | null; signer_email: string | null;
  signer_ip: string | null; signer_user_agent: string | null; created_at: string;
};
type ConversationRow = { id: string; client_id: string; created_at: string; last_message_at: string | null };
type MessageRow = {
  id: string; conversation_id: string; sender_id: string; sender_role: Role; body: string; created_at: string; read_at: string | null;
};
type AssetRow = {
  id: string; client_id: string; project_id: string | null; kind: AssetKind; title: string; formats: string;
  file_name: string; content_type: string; byte_size: number; cover_path: string | null; created_at: string;
};
type InvoiceRow = {
  id: string; client_id: string; project_id: string | null; number: string; title: string; amount_cents: number;
  paid_cents: number; status: InvoiceStatus; issued_on: string; due_on: string | null; notes: string | null; created_at: string;
};

const profile = (r: ProfileRow): Profile => {
  // Rows created before 0002 ran, or by a dashboard invite, only carry full_name.
  const names = r.first_name || r.last_name ? { firstName: r.first_name, lastName: r.last_name } : splitName(r.full_name);
  return {
    id: r.id, email: r.email, fullName: r.full_name, ...names, phone: r.phone, company: r.company, role: r.role,
    // The `v` query param changes with every upload so browsers never show a stale picture.
    avatarUrl: r.avatar_path ? `/api/avatars/${r.id}?v=${encodeURIComponent(r.avatar_path.split("/").pop() ?? "")}` : null,
    createdAt: r.created_at,
  };
};
const website = (r: WebsiteRow): WebsiteDetails => ({
  profileId: r.profile_id, currentUrl: r.current_url, newDomain: r.new_domain, hostingProvider: r.hosting_provider,
  hostingLoginUrl: r.hosting_login_url, hostingUsername: r.hosting_username, hasHostingPassword: Boolean(r.hosting_password_secret_id),
  hostingNotes: r.hosting_notes, updatedAt: r.updated_at,
});
const project = (r: ProjectRow): Project => ({
  id: r.id, clientId: r.client_id, name: r.name, summary: r.summary, status: r.status, phase: r.phase,
  startDate: r.start_date, targetLaunch: r.target_launch, nextStep: r.next_step, createdAt: r.created_at,
});
const milestone = (r: MilestoneRow): Milestone => ({
  id: r.id, projectId: r.project_id, title: r.title, dueDate: r.due_date, completedAt: r.completed_at, sortOrder: r.sort_order,
});
const update = (r: UpdateRow): ProjectUpdate => ({
  id: r.id, projectId: r.project_id, kind: r.kind, title: r.title, body: r.body,
  linkUrl: r.link_url, linkLabel: r.link_label, createdAt: r.created_at,
});
const contract = (r: ContractRow): Contract => ({
  id: r.id, clientId: r.client_id, projectId: r.project_id, title: r.title, description: r.description, status: r.status,
  documentSha256: r.document_sha256, sentAt: r.sent_at, signedAt: r.signed_at, signerName: r.signer_name,
  signerEmail: r.signer_email, signerIp: r.signer_ip, signerUserAgent: r.signer_user_agent, createdAt: r.created_at,
});
const conversation = (r: ConversationRow): Conversation => ({
  id: r.id, clientId: r.client_id, createdAt: r.created_at, lastMessageAt: r.last_message_at,
});
const message = (r: MessageRow): Message => ({
  id: r.id, conversationId: r.conversation_id, senderId: r.sender_id, senderRole: r.sender_role, body: r.body,
  createdAt: r.created_at, readAt: r.read_at,
});
const asset = (r: AssetRow): BrandAsset => ({
  id: r.id, clientId: r.client_id, projectId: r.project_id, kind: r.kind, title: r.title, formats: r.formats,
  fileName: r.file_name, contentType: r.content_type, byteSize: r.byte_size, createdAt: r.created_at,
  hasCover: Boolean(r.cover_path),
  coverKind: coverKindFromName(r.cover_path ? r.cover_path.split("/").pop() ?? null : null),
  coverVersion: r.cover_path ? r.cover_path.split("/").pop() ?? "1" : null,
});
const invoice = (r: InvoiceRow): Invoice => ({
  id: r.id, clientId: r.client_id, projectId: r.project_id, number: r.number, title: r.title,
  amountCents: r.amount_cents, paidCents: r.paid_cents, status: r.status, issuedOn: r.issued_on,
  dueOn: r.due_on, notes: r.notes, createdAt: r.created_at,
});

const BUCKET = "contracts";
const ASSETS = "assets";
const AVATARS = "avatars";
const AVATAR_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

function fail(msg: string, error: { message: string } | null): never {
  throw new Error(`${msg}: ${error?.message ?? "unknown error"}`);
}

function inviteRedirect(): string {
  const base = process.env.NEXT_PUBLIC_PORTAL_URL ?? "";
  return `${base}/auth/callback?next=${encodeURIComponent("/set-password")}`;
}

function clientInvite(user: User): ClientInvite {
  if (user.last_sign_in_at || user.email_confirmed_at || user.confirmed_at) return "joined";
  if (user.invited_at || user.confirmation_sent_at) return "invited";
  return "none";
}

function alreadyRegistered(message: string): boolean {
  return /already been registered|already exists|email address has already/i.test(message);
}

/** Production backend. Uses the service-role key on the server; callers
 *  (server actions / pages) are responsible for scoping by the signed-in user,
 *  which they do by passing clientId or checking ownership on the result. */
export class SupabaseStore implements PortalStore {
  private db: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async getProfile(id: string) {
    const { data } = await this.db.from("profiles").select("*").eq("id", id).maybeSingle<ProfileRow>();
    return data ? profile(data) : null;
  }
  async getProfileByEmail(email: string) {
    const { data } = await this.db.from("profiles").select("*").eq("email", email.trim().toLowerCase()).maybeSingle<ProfileRow>();
    return data ? profile(data) : null;
  }
  async listProfiles() {
    const { data, error } = await this.db.from("profiles").select("*").order("full_name");
    if (error) fail("Could not load clients", error);
    return (data as ProfileRow[]).map(profile);
  }
  async createClient(input: NewClientInput, options?: { sendInvite?: boolean }) {
    const email = input.email?.trim().toLowerCase() || null;
    const metadata = { full_name: input.fullName.trim(), company: input.company?.trim() || null };
    const { firstName, lastName } = splitName(input.fullName);
    const name = { full_name: input.fullName.trim(), first_name: firstName, last_name: lastName, company: input.company?.trim() || null };

    // No address yet: a profile row only. The auth user is created when the
    // email is added, using this same id.
    if (!email) {
      const id = randomUUID();
      const { error } = await this.db.from("profiles").insert({ id, email: null, role: "client", ...name });
      if (error) fail("Could not add client", error);
      return (await this.getProfile(id))!;
    }

    // The on_auth_user_created trigger creates the profile row.
    const { data, error } = options?.sendInvite
      ? await this.db.auth.admin.inviteUserByEmail(email, { data: metadata, redirectTo: inviteRedirect() })
      : await this.db.auth.admin.createUser({
          email,
          password: randomBytes(24).toString("base64url"),
          email_confirm: false,
          user_metadata: metadata,
        });
    if (error || !data.user) {
      if (error && alreadyRegistered(error.message)) throw new Error("A client with that email already exists.");
      fail(options?.sendInvite ? "Could not invite client" : "Could not add client", error);
    }
    await this.db.from("profiles").update(name).eq("id", data.user.id);
    return (await this.getProfile(data.user.id))!;
  }
  /** Creates the auth user for a profile that was saved before it had an email.
   *  The user id matches the profile id, so projects already on the client stay put. */
  private async ensureAuthUser(profile: Profile, email: string) {
    const existing = await this.db.auth.admin.getUserById(profile.id);
    if (existing.data.user) return;
    const { error } = await this.db.auth.admin.createUser({
      id: profile.id,
      email,
      password: randomBytes(24).toString("base64url"),
      email_confirm: false,
      user_metadata: { full_name: profile.fullName, company: profile.company },
    });
    if (error) {
      if (alreadyRegistered(error.message)) throw new Error("Another account already uses that email address.");
      fail("Could not save the email", error);
    }
  }
  async sendClientInvite(id: string) {
    const profile = await this.getProfile(id);
    if (!profile || profile.role !== "client") throw new Error("That client couldn't be found.");
    if (!profile.email) throw new Error("Add an email address before sending the invitation.");
    await this.ensureAuthUser(profile, profile.email);
    const { error } = await this.db.auth.admin.inviteUserByEmail(profile.email, {
      data: { full_name: profile.fullName, company: profile.company },
      redirectTo: inviteRedirect(),
    });
    if (error) {
      if (alreadyRegistered(error.message)) {
        throw new Error("This client has already signed in, so a new invitation isn't needed.");
      }
      fail("Could not send the invitation", error);
    }
  }
  async getClientInvite(id: string) {
    const { data, error } = await this.db.auth.admin.getUserById(id);
    if (error || !data.user) return "none" as const;
    return clientInvite(data.user);
  }
  async listClientInvites() {
    const invites: Record<string, ClientInvite> = {};
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await this.db.auth.admin.listUsers({ page, perPage: 200 });
      if (error) fail("Could not load invitations", error);
      for (const user of data.users) invites[user.id] = clientInvite(user);
      if (data.users.length < 200) break;
    }
    return invites;
  }
  async promoteToAdmin(id: string) {
    await this.db.from("profiles").update({ role: "admin" }).eq("id", id);
  }
  async setProfileName(id: string, fullName: string) {
    const { firstName, lastName } = splitName(fullName);
    await this.db
      .from("profiles")
      .update({ full_name: fullName.trim(), first_name: firstName, last_name: lastName })
      .eq("id", id);
  }

  async listProjects(clientId?: string) {
    let q = this.db.from("projects").select("*").order("created_at", { ascending: false });
    if (clientId) q = q.eq("client_id", clientId);
    const { data, error } = await q;
    if (error) fail("Could not load projects", error);
    return (data as ProjectRow[]).map(project);
  }
  async getProject(id: string): Promise<ProjectDetail | null> {
    const { data: p } = await this.db.from("projects").select("*").eq("id", id).maybeSingle<ProjectRow>();
    if (!p) return null;
    const [{ data: ms }, { data: us }, client] = await Promise.all([
      this.db.from("milestones").select("*").eq("project_id", id).order("sort_order"),
      this.db.from("project_updates").select("*").eq("project_id", id).order("created_at", { ascending: false }),
      this.getProfile(p.client_id),
    ]);
    if (!client) return null;
    return {
      ...project(p),
      client,
      milestones: ((ms ?? []) as MilestoneRow[]).map(milestone),
      updates: ((us ?? []) as UpdateRow[]).map(update),
    };
  }
  async createProject(input: NewProjectInput) {
    const { data, error } = await this.db
      .from("projects")
      .insert({
        client_id: input.clientId, name: input.name, summary: input.summary, phase: input.phase, status: input.status,
        start_date: input.startDate, target_launch: input.targetLaunch, next_step: input.nextStep,
      })
      .select("*")
      .single<ProjectRow>();
    if (error || !data) fail("Could not create project", error);
    return project(data);
  }
  async updateProject(id: string, patch: ProjectPatch) {
    const row: Partial<ProjectRow> = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.summary !== undefined) row.summary = patch.summary;
    if (patch.phase !== undefined) row.phase = patch.phase;
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.targetLaunch !== undefined) row.target_launch = patch.targetLaunch;
    if (patch.nextStep !== undefined) row.next_step = patch.nextStep;
    const { data, error } = await this.db.from("projects").update(row).eq("id", id).select("*").single<ProjectRow>();
    if (error || !data) fail("Could not update project", error);
    return project(data);
  }
  async moveProject(id: string, clientId: string) {
    const target = await this.getProfile(clientId);
    if (!target || target.role !== "client") throw new Error("Choose a client.");
    const current = await this.getProject(id);
    if (!current) throw new Error("Project not found.");
    if (current.clientId === clientId) return current;
    const { data, error } = await this.db.from("projects").update({ client_id: clientId }).eq("id", id).select("*").single<ProjectRow>();
    if (error || !data) fail("Could not move the project", error);
    const moved = await Promise.all([
      this.db.from("contracts").update({ client_id: clientId }).eq("project_id", id),
      this.db.from("brand_assets").update({ client_id: clientId }).eq("project_id", id),
      this.db.from("invoices").update({ client_id: clientId }).eq("project_id", id),
    ]);
    for (const result of moved) {
      if (result.error) fail("Could not move everything attached to the project", result.error);
    }
    return project(data);
  }
  async addMilestone(projectId: string, title: string, dueDate: string | null) {
    const { count } = await this.db.from("milestones").select("id", { count: "exact", head: true }).eq("project_id", projectId);
    const { data, error } = await this.db
      .from("milestones")
      .insert({ project_id: projectId, title, due_date: dueDate, sort_order: count ?? 0 })
      .select("*")
      .single<MilestoneRow>();
    if (error || !data) fail("Could not add milestone", error);
    return milestone(data);
  }
  async setMilestoneComplete(id: string, complete: boolean) {
    await this.db.from("milestones").update({ completed_at: complete ? new Date().toISOString() : null }).eq("id", id);
  }
  async deleteMilestone(id: string) {
    await this.db.from("milestones").delete().eq("id", id);
  }
  async addUpdate(projectId: string, input: Pick<ProjectUpdate, "kind" | "title" | "body" | "linkUrl" | "linkLabel">) {
    const { data, error } = await this.db
      .from("project_updates")
      .insert({ project_id: projectId, kind: input.kind, title: input.title, body: input.body, link_url: input.linkUrl, link_label: input.linkLabel })
      .select("*")
      .single<UpdateRow>();
    if (error || !data) fail("Could not post update", error);
    return update(data);
  }

  async listContracts(clientId?: string) {
    let q = this.db.from("contracts").select("*").order("sent_at", { ascending: false });
    if (clientId) q = q.eq("client_id", clientId);
    const { data, error } = await q;
    if (error) fail("Could not load agreements", error);
    return (data as ContractRow[]).map(contract);
  }
  async getContract(id: string): Promise<ContractDetail | null> {
    const { data: c } = await this.db.from("contracts").select("*").eq("id", id).maybeSingle<ContractRow>();
    if (!c) return null;
    const [client, proj] = await Promise.all([
      this.getProfile(c.client_id),
      c.project_id
        ? this.db.from("projects").select("*").eq("id", c.project_id).maybeSingle<ProjectRow>().then((r) => (r.data ? project(r.data) : null))
        : Promise.resolve(null),
    ]);
    if (!client) return null;
    return { ...contract(c), client, project: proj };
  }
  async getContractPdf(id: string, variant: "original" | "signed") {
    const { data, error } = await this.db.storage.from(BUCKET).download(`${id}/${variant}.pdf`);
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  }
  /** The browser PUTs the PDF straight to this signed URL (valid for two
   *  hours, single object, bucket limits of 25 MB / application/pdf still
   *  apply), so the file never passes through the Vercel function, whose
   *  request body is capped at 4.5 MB. */
  async createContractUploadUrl(id: string) {
    const { data, error } = await this.db.storage.from(BUCKET).createSignedUploadUrl(`${id}/original.pdf`);
    if (error || !data) fail("Could not prepare the upload", error);
    return { url: data.signedUrl, headers: { "Content-Type": "application/pdf" } };
  }
  async putContractUpload(id: string, pdf: Uint8Array) {
    const up = await this.db.storage.from(BUCKET).upload(`${id}/original.pdf`, pdf, { contentType: "application/pdf", upsert: true });
    if (up.error) fail("Could not store the PDF", up.error);
  }
  async readContractUpload(id: string) {
    return this.getContractPdf(id, "original");
  }
  async discardContractUpload(id: string) {
    await this.db.storage.from(BUCKET).remove([`${id}/original.pdf`]);
  }
  async createContract(input: NewContractInput) {
    const { data, error } = await this.db
      .from("contracts")
      .insert({
        id: input.id, client_id: input.clientId, project_id: input.projectId, title: input.title.trim(),
        description: input.description?.trim() || null, document_sha256: sha256Hex(input.pdf),
      })
      .select("*")
      .single<ContractRow>();
    if (error || !data) {
      // 23505 = an agreement with this id already exists, so the stored PDF
      // belongs to it and must stay put.
      if (error?.code === "23505") throw new Error("This agreement was already sent.");
      await this.discardContractUpload(input.id);
      fail("Could not create agreement", error);
    }
    return contract(data);
  }
  async signContract(input: SignatureInput, signer: Profile) {
    const { data: c } = await this.db.from("contracts").select("*").eq("id", input.contractId).maybeSingle<ContractRow>();
    if (!c) throw new Error("Agreement not found.");
    if (c.client_id !== signer.id) throw new Error("This agreement is not yours to sign.");
    if (c.status !== "awaiting_signature") throw new Error("This agreement is no longer awaiting a signature.");
    const original = await this.getContractPdf(c.id, "original");
    if (!original) throw new Error("The agreement file is missing.");

    const signedAt = new Date();
    const signed = await stampSignature(original, {
      contractId: c.id, contractTitle: c.title, signerName: input.signerName, signerEmail: signer.email ?? "", signedAt,
      ip: input.ip, userAgent: input.userAgent, documentSha256: c.document_sha256, signatureImage: input.signatureImage,
    });
    const up = await this.db.storage.from(BUCKET).upload(`${c.id}/signed.pdf`, signed, { contentType: "application/pdf", upsert: true });
    if (up.error) fail("Could not store the signed PDF", up.error);

    const { data, error } = await this.db
      .from("contracts")
      .update({
        status: "signed", signed_at: signedAt.toISOString(), signer_name: input.signerName, signer_email: signer.email,
        signer_ip: input.ip, signer_user_agent: input.userAgent,
      })
      .eq("id", c.id)
      .eq("status", "awaiting_signature")
      .select("*")
      .single<ContractRow>();
    if (error || !data) fail("Could not record the signature", error);
    return contract(data);
  }
  async voidContract(id: string) {
    await this.db.from("contracts").update({ status: "void" }).eq("id", id).eq("status", "awaiting_signature");
  }

  private async mustProfile(id: string): Promise<Profile> {
    const p = await this.getProfile(id);
    if (!p) throw new Error("Profile not found.");
    return p;
  }
  async updateProfile(id: string, patch: ProfilePatch) {
    const current = await this.mustProfile(id);
    const row: Partial<ProfileRow> = {};
    if (patch.firstName !== undefined || patch.lastName !== undefined) {
      row.first_name = (patch.firstName ?? current.firstName).trim();
      row.last_name = (patch.lastName ?? current.lastName).trim();
      row.full_name = joinName(row.first_name, row.last_name);
    }
    if (patch.phone !== undefined) row.phone = patch.phone?.trim() || null;
    if (patch.company !== undefined) row.company = patch.company?.trim() || null;
    const { data, error } = await this.db.from("profiles").update(row).eq("id", id).select("*").single<ProfileRow>();
    if (error || !data) fail("Could not save profile", error);
    return profile(data);
  }
  async setProfileEmail(id: string, email: string) {
    const current = await this.getProfile(id);
    if (!current) throw new Error("Profile not found.");
    const e = email.trim().toLowerCase();
    const existing = await this.db.auth.admin.getUserById(id);
    if (!existing.data.user) {
      // First address on a client saved without one. Leave them unconfirmed
      // so they still can't sign in until the invitation is sent.
      await this.ensureAuthUser(current, e);
    } else {
      const auth = await this.db.auth.admin.updateUserById(id, { email: e, email_confirm: true });
      if (auth.error) {
        if (alreadyRegistered(auth.error.message)) throw new Error("Another account already uses that email address.");
        fail("Could not update the sign-in email", auth.error);
      }
    }
    const { data, error } = await this.db.from("profiles").update({ email: e }).eq("id", id).select("*").single<ProfileRow>();
    if (error || !data) fail("Could not update email", error);
    return profile(data);
  }
  async getWebsiteDetails(profileId: string) {
    const { data, error } = await this.db.from("client_websites").select("*").eq("profile_id", profileId).maybeSingle<WebsiteRow>();
    if (error) fail("Could not load website details", error);
    return data ? website(data) : null;
  }
  async saveWebsiteDetails(profileId: string, input: WebsiteDetailsInput) {
    const { error } = await this.db.from("client_websites").upsert({
      profile_id: profileId, current_url: input.currentUrl, new_domain: input.newDomain, hosting_provider: input.hostingProvider,
      hosting_login_url: input.hostingLoginUrl, hosting_username: input.hostingUsername,
      hosting_notes: input.hostingNotes, updated_at: new Date().toISOString(),
    });
    if (error) fail("Could not save website details", error);
    // The password never touches the table directly: a security-definer
    // function stores it as a Vault secret (see 0003). Deliberately no logging.
    if (input.hostingPassword !== undefined) {
      const rpc = await this.db.rpc("set_hosting_password", { p_profile_id: profileId, p_password: input.hostingPassword ?? "" });
      if (rpc.error) fail("Could not store the hosting password", rpc.error);
    }
    const saved = await this.getWebsiteDetails(profileId);
    if (!saved) throw new Error("Could not save website details.");
    return saved;
  }
  async revealHostingPassword(profileId: string) {
    const { data, error } = await this.db.rpc("get_hosting_password", { p_profile_id: profileId });
    if (error) fail("Could not read the hosting password", error);
    return typeof data === "string" && data !== "" ? data : null;
  }
  private async avatarPath(profileId: string): Promise<string | null> {
    const { data } = await this.db.from("profiles").select("avatar_path").eq("id", profileId).maybeSingle<{ avatar_path: string | null }>();
    return data?.avatar_path ?? null;
  }
  async getAvatar(profileId: string) {
    const path = await this.avatarPath(profileId);
    if (!path) return null;
    const { data, error } = await this.db.storage.from(AVATARS).download(path);
    if (error || !data) return null;
    return { bytes: new Uint8Array(await data.arrayBuffer()), contentType: data.type || "application/octet-stream" };
  }
  async setAvatar(profileId: string, file: AvatarFile) {
    const previous = await this.avatarPath(profileId);
    const path = `${profileId}/${Date.now().toString(36)}.${AVATAR_EXT[file.contentType] ?? "img"}`;
    const up = await this.db.storage.from(AVATARS).upload(path, file.bytes, { contentType: file.contentType, cacheControl: "31536000" });
    if (up.error) fail("Could not upload the picture", up.error);
    const { data, error } = await this.db.from("profiles").update({ avatar_path: path }).eq("id", profileId).select("*").single<ProfileRow>();
    if (error || !data) {
      await this.db.storage.from(AVATARS).remove([path]);
      fail("Could not save the picture", error);
    }
    if (previous && previous !== path) await this.db.storage.from(AVATARS).remove([previous]);
    return profile(data);
  }
  async removeAvatar(profileId: string) {
    const previous = await this.avatarPath(profileId);
    const { data, error } = await this.db.from("profiles").update({ avatar_path: null }).eq("id", profileId).select("*").single<ProfileRow>();
    if (error || !data) fail("Could not remove the picture", error);
    if (previous) await this.db.storage.from(AVATARS).remove([previous]);
    return profile(data);
  }

  async getOrCreateConversation(clientId: string) {
    const existing = await this.db.from("conversations").select("*").eq("client_id", clientId).maybeSingle<ConversationRow>();
    if (existing.data) return conversation(existing.data);
    // Two first visits at once (say, the client and Melanie opening the
    // thread together) can both find nothing: the unique client_id makes
    // the loser's insert fail, so re-read instead of throwing.
    const inserted = await this.db.from("conversations").insert({ client_id: clientId }).select("*").single<ConversationRow>();
    if (inserted.data) return conversation(inserted.data);
    const retry = await this.db.from("conversations").select("*").eq("client_id", clientId).maybeSingle<ConversationRow>();
    if (!retry.data) fail("Could not open the conversation", inserted.error);
    return conversation(retry.data);
  }
  async getConversation(id: string) {
    const { data } = await this.db.from("conversations").select("*").eq("id", id).maybeSingle<ConversationRow>();
    return data ? conversation(data) : null;
  }
  async listConversations(): Promise<ConversationSummary[]> {
    const { data, error } = await this.db
      .from("conversations")
      .select("*")
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) fail("Could not load the inbox", error);
    const rows = (data ?? []) as ConversationRow[];
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [{ data: profiles }, { data: unread }, latest] = await Promise.all([
      this.db.from("profiles").select("*").in("id", rows.map((r) => r.client_id)),
      this.db.from("messages").select("conversation_id").in("conversation_id", ids).eq("sender_role", "client").is("read_at", null),
      // One small query per thread beats pulling every message; the studio
      // has a handful of clients, not thousands.
      Promise.all(
        ids.map((id) =>
          this.db.from("messages").select("*").eq("conversation_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle<MessageRow>(),
        ),
      ),
    ]);
    const byId = new Map(((profiles ?? []) as ProfileRow[]).map((p) => [p.id, profile(p)]));
    const unreadCounts = new Map<string, number>();
    for (const u of (unread ?? []) as { conversation_id: string }[]) {
      unreadCounts.set(u.conversation_id, (unreadCounts.get(u.conversation_id) ?? 0) + 1);
    }
    return rows.flatMap((r, i) => {
      const client = byId.get(r.client_id);
      if (!client) return [];
      const last = latest[i]?.data;
      return [{ ...conversation(r), client, lastMessage: last ? message(last) : null, unreadCount: unreadCounts.get(r.id) ?? 0 }];
    });
  }
  async listMessages(conversationId: string, after?: string) {
    let q = this.db.from("messages").select("*").eq("conversation_id", conversationId).order("created_at");
    if (after) q = q.gt("created_at", after);
    const { data, error } = await q;
    if (error) fail("Could not load messages", error);
    return ((data ?? []) as MessageRow[]).map(message);
  }
  async sendMessage(conversationId: string, sender: Profile, body: string) {
    const { data, error } = await this.db
      .from("messages")
      .insert({ conversation_id: conversationId, sender_id: sender.id, sender_role: sender.role, body })
      .select("*")
      .single<MessageRow>();
    if (error || !data) fail("Could not send the message", error);
    return message(data);
  }
  async markConversationRead(conversationId: string, viewerRole: Role) {
    const { data, error } = await this.db
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .neq("sender_role", viewerRole)
      .is("read_at", null)
      .select("id");
    if (error) fail("Could not mark messages read", error);
    return data?.length ?? 0;
  }
  async countUnreadMessages(viewer: Profile) {
    if (viewer.role === "admin") {
      const { count } = await this.db.from("messages").select("id", { count: "exact", head: true }).eq("sender_role", "client").is("read_at", null);
      return count ?? 0;
    }
    const { data: c } = await this.db.from("conversations").select("id").eq("client_id", viewer.id).maybeSingle<{ id: string }>();
    if (!c) return 0;
    const { count } = await this.db
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", c.id)
      .eq("sender_role", "admin")
      .is("read_at", null);
    return count ?? 0;
  }

  async listAssets(clientId?: string) {
    let q = this.db.from("brand_assets").select("*").order("created_at", { ascending: false });
    if (clientId) q = q.eq("client_id", clientId);
    const { data, error } = await q;
    if (error) fail("Could not load brand assets", error);
    return ((data ?? []) as AssetRow[]).map(asset);
  }
  async getAsset(id: string) {
    const { data } = await this.db.from("brand_assets").select("*").eq("id", id).maybeSingle<AssetRow>();
    return data ? asset(data) : null;
  }
  async createAssetUploadUrl(id: string, contentType: string) {
    const { data, error } = await this.db.storage.from(ASSETS).createSignedUploadUrl(`${id}/file`);
    if (error || !data) fail("Could not prepare the upload", error);
    return { url: data.signedUrl, headers: { "Content-Type": contentType || "application/octet-stream" } };
  }
  async putAssetUpload(id: string, bytes: Uint8Array, contentType: string) {
    const up = await this.db.storage.from(ASSETS).upload(`${id}/file`, bytes, { contentType, upsert: true });
    if (up.error) fail("Could not store the file", up.error);
  }
  async confirmAssetUpload(id: string) {
    const { data, error } = await this.db.storage.from(ASSETS).list(id);
    if (error) return null;
    const file = data?.find((o) => o.name === "file");
    if (!file) return null;
    const size = Number((file.metadata as { size?: number } | null)?.size ?? 0);
    return { byteSize: size };
  }
  async discardAssetUpload(id: string) {
    await this.db.storage.from(ASSETS).remove([`${id}/file`]);
  }
  async createAsset(input: NewAssetInput) {
    const { data, error } = await this.db
      .from("brand_assets")
      .insert({
        id: input.id, client_id: input.clientId, project_id: input.projectId, kind: input.kind,
        title: input.title.trim(), formats: input.formats.trim(), file_name: input.fileName,
        content_type: input.contentType, byte_size: input.byteSize,
      })
      .select("*")
      .single<AssetRow>();
    if (error || !data) fail("Could not save the asset", error);
    return asset(data);
  }
  async deleteAsset(id: string) {
    const row = await this.getAsset(id);
    const paths = [`${id}/file`];
    if (row?.coverVersion) paths.push(`${id}/${row.coverVersion}`);
    await this.db.storage.from(ASSETS).remove(paths);
    const { error } = await this.db.from("brand_assets").delete().eq("id", id);
    if (error) fail("Could not remove the asset", error);
  }
  async setAssetCover(id: string, file: AvatarFile) {
    const previous = await this.getAsset(id);
    if (!previous) throw new Error("Collection not found.");
    const ext = AVATAR_EXT[file.contentType] ?? "img";
    const version = Date.now().toString(36);
    const path = `${id}/cover-${version}.${ext}`;
    const up = await this.db.storage.from(ASSETS).upload(path, file.bytes, { contentType: file.contentType, cacheControl: "31536000", upsert: true });
    if (up.error) fail("Could not upload the cover", up.error);
    const { data, error } = await this.db.from("brand_assets").update({ cover_path: path }).eq("id", id).select("*").single<AssetRow>();
    if (error || !data) {
      await this.db.storage.from(ASSETS).remove([path]);
      fail("Could not save the cover", error);
    }
    if (previous.coverVersion) await this.db.storage.from(ASSETS).remove([`${id}/${previous.coverVersion}`]);
    return asset(data);
  }
  async createAssetCoverUploadUrl(id: string, objectName: string, contentType: string) {
    if (!isCoverVideoName(objectName)) throw new Error("That cover couldn't be saved.");
    const { data, error } = await this.db.storage.from(ASSETS).createSignedUploadUrl(`${id}/${objectName}`);
    if (error || !data) fail("Could not prepare the upload", error);
    return { url: data.signedUrl, headers: { "Content-Type": contentType } };
  }
  async stageAssetCoverUpload() {
    throw new Error("Cover videos upload straight to storage.");
  }
  async finalizeAssetCover(id: string, objectName: string) {
    if (!isCoverVideoName(objectName)) throw new Error("That cover couldn't be saved.");
    const previous = await this.getAsset(id);
    if (!previous) throw new Error("Collection not found.");
    const path = `${id}/${objectName}`;
    const listed = await this.db.storage.from(ASSETS).list(id);
    if (listed.error) fail("Could not check the cover", listed.error);
    const obj = listed.data?.find((o) => o.name === objectName);
    const size = Number((obj?.metadata as { size?: number } | null)?.size ?? 0);
    if (!obj || size <= 0) throw new Error("The video didn't finish uploading. Please try again.");
    if (size > COVER_VIDEO_MAX_BYTES) {
      await this.db.storage.from(ASSETS).remove([path]);
      throw new Error("Cover videos need to be under 50 MB.");
    }
    const signed = await this.db.storage.from(ASSETS).createSignedUrl(path, 60);
    if (signed.error || !signed.data) fail("Could not check the cover", signed.error);
    const head = await fetch(signed.data.signedUrl, { headers: { Range: "bytes=0-255" } });
    if (!head.ok && head.status !== 206) throw new Error("The video didn't finish uploading. Please try again.");
    const expected = objectName.endsWith(".webm") ? "video/webm" : "video/mp4";
    if (sniffVideoType(new Uint8Array(await head.arrayBuffer())) !== expected) {
      await this.db.storage.from(ASSETS).remove([path]);
      throw new Error("Use an MP4 or WebM video. The file is saved exactly as you upload it.");
    }
    const { data, error } = await this.db.from("brand_assets").update({ cover_path: path }).eq("id", id).select("*").single<AssetRow>();
    if (error || !data) {
      await this.db.storage.from(ASSETS).remove([path]);
      fail("Could not save the cover", error);
    }
    if (previous.coverVersion && previous.coverVersion !== objectName) {
      await this.db.storage.from(ASSETS).remove([`${id}/${previous.coverVersion}`]);
    }
    return asset(data);
  }
  async removeAssetCover(id: string) {
    const row = await this.getAsset(id);
    if (row?.coverVersion) await this.db.storage.from(ASSETS).remove([`${id}/${row.coverVersion}`]);
    const { error } = await this.db.from("brand_assets").update({ cover_path: null }).eq("id", id);
    if (error) fail("Could not remove the cover", error);
  }
  async getAssetCover(id: string) {
    const { data: row } = await this.db.from("brand_assets").select("cover_path").eq("id", id).maybeSingle<{ cover_path: string | null }>();
    if (!row?.cover_path) return null;
    const { data, error } = await this.db.storage.from(ASSETS).download(row.cover_path);
    if (error || !data) return null;
    return { bytes: new Uint8Array(await data.arrayBuffer()), contentType: data.type || "image/jpeg" };
  }
  async openAssetCover(id: string) {
    const { data: row } = await this.db.from("brand_assets").select("cover_path").eq("id", id).maybeSingle<{ cover_path: string | null }>();
    if (!row?.cover_path) return null;
    const name = row.cover_path.split("/").pop() ?? "";
    if (coverKindFromName(name) !== "video") return this.getAssetCover(id);
    const { data, error } = await this.db.storage.from(ASSETS).createSignedUrl(row.cover_path, 60 * 60 * 6);
    if (error || !data) return null;
    return { url: data.signedUrl };
  }
  async openAsset(id: string) {
    const row = await this.getAsset(id);
    if (!row) return null;
    const { data, error } = await this.db.storage.from(ASSETS).createSignedUrl(`${id}/file`, 60, { download: row.fileName });
    if (error || !data) return null;
    return { url: data.signedUrl };
  }

  async listInvoices(clientId?: string) {
    let q = this.db.from("invoices").select("*").order("issued_on", { ascending: false });
    if (clientId) q = q.eq("client_id", clientId);
    const { data, error } = await q;
    if (error) fail("Could not load invoices", error);
    return ((data ?? []) as InvoiceRow[]).map(invoice);
  }
  async getInvoice(id: string) {
    const { data } = await this.db.from("invoices").select("*").eq("id", id).maybeSingle<InvoiceRow>();
    return data ? invoice(data) : null;
  }
  async createInvoice(input: NewInvoiceInput) {
    const { data, error } = await this.db
      .from("invoices")
      .insert({
        client_id: input.clientId, project_id: input.projectId, number: input.number.trim(),
        title: input.title.trim(), amount_cents: input.amountCents, paid_cents: Math.min(input.paidCents, input.amountCents),
        issued_on: input.issuedOn, due_on: input.dueOn, notes: input.notes,
      })
      .select("*")
      .single<InvoiceRow>();
    if (error || !data) fail("Could not create the invoice", error);
    return invoice(data);
  }
  async setInvoicePaid(id: string, paidCents: number) {
    const current = await this.getInvoice(id);
    if (!current) throw new Error("Invoice not found.");
    if (current.status === "void") throw new Error("This invoice was withdrawn.");
    const paid = Math.max(0, Math.min(paidCents, current.amountCents));
    const { data, error } = await this.db.from("invoices").update({ paid_cents: paid }).eq("id", id).select("*").single<InvoiceRow>();
    if (error || !data) fail("Could not record the payment", error);
    return invoice(data);
  }
  async voidInvoice(id: string) {
    const { error } = await this.db.from("invoices").update({ status: "void" }).eq("id", id);
    if (error) fail("Could not withdraw the invoice", error);
  }
}
