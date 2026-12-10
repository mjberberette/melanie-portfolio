export type Role = "client" | "admin";

export interface Profile {
  id: string;
  /** Null until an address is added. They cannot be invited or sign in before then. */
  email: string | null;
  /** Display name; always kept equal to `${firstName} ${lastName}` when either is set. */
  fullName: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  company: string | null;
  role: Role;
  /** Same-origin URL that streams the avatar (see /api/avatars/[id]), or null. */
  avatarUrl: string | null;
  createdAt: string;
}

/** Fields a client can change about themselves (admins can also change company). */
export interface ProfilePatch {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  company?: string | null;
}

/** The client's web presence: where they are today, where they're going, and
 *  how to get into their domain/hosting account. The login fields are
 *  sensitive — never log them and only show them to the owner or an admin.
 *  The password itself is never part of this object: it's encrypted at rest
 *  and only fetched on demand through `revealHostingPassword`. */
export interface WebsiteDetails {
  profileId: string;
  currentUrl: string | null;
  newDomain: string | null;
  hostingProvider: string | null;
  hostingLoginUrl: string | null;
  hostingUsername: string | null;
  hasHostingPassword: boolean;
  hostingNotes: string | null;
  updatedAt: string | null;
}

export type WebsiteDetailsInput = Omit<WebsiteDetails, "profileId" | "updatedAt" | "hasHostingPassword"> & {
  /** `undefined` keeps the stored password, `null` removes it, a string replaces it. */
  hostingPassword?: string | null;
};

export interface AvatarFile {
  bytes: Uint8Array;
  contentType: string;
}

export const PHASES = ["discovery", "strategy", "design", "build", "launch"] as const;
export type Phase = (typeof PHASES)[number];

export const PHASE_LABELS: Record<Phase, string> = {
  discovery: "Discovery",
  strategy: "Strategy",
  design: "Design",
  build: "Build",
  launch: "Launch",
};

export const PROJECT_STATUSES = [
  "on_track",
  "awaiting_client",
  "at_risk",
  "on_hold",
  "complete",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  on_track: "On track",
  awaiting_client: "Awaiting your input",
  at_risk: "At risk",
  on_hold: "On hold",
  complete: "Complete",
};

export interface Project {
  id: string;
  clientId: string;
  name: string;
  summary: string;
  status: ProjectStatus;
  phase: Phase;
  startDate: string; // ISO date
  targetLaunch: string | null; // ISO date
  nextStep: string | null;
  createdAt: string;
}

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  dueDate: string | null;
  completedAt: string | null;
  sortOrder: number;
}

export const UPDATE_KINDS = ["update", "deliverable", "decision"] as const;
export type UpdateKind = (typeof UPDATE_KINDS)[number];

export interface ProjectUpdate {
  id: string;
  projectId: string;
  kind: UpdateKind;
  title: string;
  body: string;
  linkUrl: string | null;
  linkLabel: string | null;
  createdAt: string;
}

export interface ProjectDetail extends Project {
  milestones: Milestone[];
  updates: ProjectUpdate[];
  client: Profile;
}

export const CONTRACT_STATUSES = ["awaiting_signature", "signed", "void"] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  awaiting_signature: "Awaiting signature",
  signed: "Signed",
  void: "Void",
};

export interface Contract {
  id: string;
  clientId: string;
  projectId: string | null;
  title: string;
  description: string | null;
  status: ContractStatus;
  documentSha256: string;
  sentAt: string;
  signedAt: string | null;
  signerName: string | null;
  signerEmail: string | null;
  signerIp: string | null;
  signerUserAgent: string | null;
  createdAt: string;
}

export interface ContractDetail extends Contract {
  client: Profile;
  project: Project | null;
}

export interface SignatureInput {
  contractId: string;
  signerName: string;
  /** PNG data URL from the signature pad, or null when the client typed their name. */
  signatureImage: string | null;
  ip: string | null;
  userAgent: string | null;
}

export interface NewClientInput {
  /** Null when the client is saved before they have an address. */
  email: string | null;
  fullName: string;
  company: string | null;
}

/** Whether a client has been emailed an invitation, and whether they've used it. */
export type ClientInvite = "none" | "invited" | "joined";

export interface NewProjectInput {
  clientId: string;
  name: string;
  summary: string;
  phase: Phase;
  status: ProjectStatus;
  startDate: string;
  targetLaunch: string | null;
  nextStep: string | null;
}

export type ProjectPatch = Partial<
  Pick<Project, "name" | "summary" | "phase" | "status" | "targetLaunch" | "nextStep">
>;

export interface NewContractInput {
  /** The upload id the PDF was stored under; becomes the agreement's id. */
  id: string;
  clientId: string;
  projectId: string | null;
  title: string;
  description: string | null;
  /** The uploaded bytes, already validated by the caller. */
  pdf: Uint8Array;
}

/** Where the browser should PUT an agreement PDF. Uploading straight to
 *  storage keeps multi-megabyte files out of the server's request path,
 *  which Vercel caps at 4.5 MB. */
export interface ContractUploadTarget {
  url: string;
  headers: Record<string, string>;
}

/* Brand assets -------------------------------------------------------- */

export const ASSET_KINDS = ["logo", "palette", "typography", "guidelines", "social", "kit", "other"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  logo: "Logo suite",
  palette: "Color palette",
  typography: "Typography",
  guidelines: "Brand guidelines",
  social: "Social media",
  kit: "Complete brand kit",
  other: "File",
};

/** One downloadable collection shared with a client — a logo suite, a
 *  palette, a guidelines PDF, a zip of the full kit. */
export interface BrandAsset {
  id: string;
  clientId: string;
  projectId: string | null;
  kind: AssetKind;
  title: string;
  /** Short line under the title, e.g. "SVG, PNG, EPS, PDF". */
  formats: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  createdAt: string;
  /** True when an admin has set a cover for the card. */
  hasCover: boolean;
  /** Picture or silent looping video. Null when the card still shows the icon. */
  coverKind: "image" | "video" | null;
  /** Changes on every cover upload so the browser doesn't keep the old file. */
  coverVersion: string | null;
}

export interface NewAssetInput {
  id: string;
  clientId: string;
  projectId: string | null;
  kind: AssetKind;
  title: string;
  formats: string;
  fileName: string;
  contentType: string;
  byteSize: number;
}

/** 50 MB. Brand kits are zips; the browser uploads straight to storage so
 *  the file never hits the hosting platform's request-body cap. */
export const ASSET_MAX_BYTES = 50 * 1024 * 1024;
export const ASSET_MAX_LABEL = "50 MB";

/* Invoices ------------------------------------------------------------ */

/** `void` invoices are withdrawn and don't count toward paid or owed. */
export const INVOICE_STATUSES = ["open", "void"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export interface Invoice {
  id: string;
  clientId: string;
  projectId: string | null;
  /** Studio-facing number, e.g. "INV-1042". */
  number: string;
  title: string;
  amountCents: number;
  paidCents: number;
  status: InvoiceStatus;
  issuedOn: string;
  dueOn: string | null;
  notes: string | null;
  createdAt: string;
}

export interface NewInvoiceInput {
  clientId: string;
  projectId: string | null;
  number: string;
  title: string;
  amountCents: number;
  paidCents: number;
  issuedOn: string;
  dueOn: string | null;
  notes: string | null;
}

/* Messaging ------------------------------------------------------------ */

export const MESSAGE_MAX_LENGTH = 4000;

/** One thread per client, shared with every admin. */
export interface Conversation {
  id: string;
  clientId: string;
  createdAt: string;
  lastMessageAt: string | null;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: Role;
  /** Plain text; line breaks preserved, rendered without markup. */
  body: string;
  createdAt: string;
  /** When the other side first viewed it, or null while unread. */
  readAt: string | null;
}

/** An inbox row: the conversation, who it's with, and what's new for admins. */
export interface ConversationSummary extends Conversation {
  client: Profile;
  lastMessage: Message | null;
  /** Messages from the client that no admin has read yet. */
  unreadCount: number;
}

/** Everything the app needs from a backend. Implemented twice: an in-memory
 *  demo store for local previews and a Supabase store for production. */
export interface PortalStore {
  getProfile(id: string): Promise<Profile | null>;
  getProfileByEmail(email: string): Promise<Profile | null>;
  listProfiles(): Promise<Profile[]>;
  /** `sendInvite` emails the invitation. Without it, the account exists and the
   *  invitation can be sent later. */
  createClient(input: NewClientInput, options?: { sendInvite?: boolean }): Promise<Profile>;
  /** Emails the invitation. Safe to call again until the client has signed in. */
  sendClientInvite(id: string): Promise<void>;
  getClientInvite(id: string): Promise<ClientInvite>;
  listClientInvites(): Promise<Record<string, ClientInvite>>;
  promoteToAdmin(id: string): Promise<void>;
  setProfileName(id: string, fullName: string): Promise<void>;

  listProjects(clientId?: string): Promise<Project[]>;
  getProject(id: string): Promise<ProjectDetail | null>;
  createProject(input: NewProjectInput): Promise<Project>;
  updateProject(id: string, patch: ProjectPatch): Promise<Project>;
  /** Points the project at another client. Agreements, brand files, and invoices
   *  tied to the project move too. Messages stay with the original client. */
  moveProject(id: string, clientId: string): Promise<Project>;
  addMilestone(projectId: string, title: string, dueDate: string | null): Promise<Milestone>;
  setMilestoneComplete(id: string, complete: boolean): Promise<void>;
  deleteMilestone(id: string): Promise<void>;
  addUpdate(
    projectId: string,
    input: Pick<ProjectUpdate, "kind" | "title" | "body" | "linkUrl" | "linkLabel">,
  ): Promise<ProjectUpdate>;

  listContracts(clientId?: string): Promise<Contract[]>;
  getContract(id: string): Promise<ContractDetail | null>;
  getContractPdf(id: string, variant: "original" | "signed"): Promise<Uint8Array | null>;
  /** A short-lived, direct-to-storage upload target for the PDF of a
   *  not-yet-created agreement, or null when the store has no external
   *  storage (the demo store) and the PDF should be PUT to the portal's own
   *  upload route, which calls putContractUpload. */
  createContractUploadUrl(id: string): Promise<ContractUploadTarget | null>;
  putContractUpload(id: string, pdf: Uint8Array): Promise<void>;
  /** The bytes uploaded under `id`, or null if the upload never finished. */
  readContractUpload(id: string): Promise<Uint8Array | null>;
  discardContractUpload(id: string): Promise<void>;
  /** Records the agreement for an upload that has already been validated. */
  createContract(input: NewContractInput): Promise<Contract>;
  signContract(input: SignatureInput, signer: Profile): Promise<Contract>;
  voidContract(id: string): Promise<void>;

  /* Profile self-service (also used by admins on a client's behalf) */
  updateProfile(id: string, patch: ProfilePatch): Promise<Profile>;
  /** Changes the address on the profile row only; auth-level email changes
   *  are handled by the caller (Supabase confirms them by email first). */
  setProfileEmail(id: string, email: string): Promise<Profile>;
  getWebsiteDetails(profileId: string): Promise<WebsiteDetails | null>;
  saveWebsiteDetails(profileId: string, input: WebsiteDetailsInput): Promise<WebsiteDetails>;
  /** Decrypts and returns the hosting password. Server-side only; callers must
   *  have already checked the requester is the owner or an admin. */
  revealHostingPassword(profileId: string): Promise<string | null>;
  getAvatar(profileId: string): Promise<AvatarFile | null>;
  setAvatar(profileId: string, file: AvatarFile): Promise<Profile>;
  removeAvatar(profileId: string): Promise<Profile>;

  /* Messaging */
  /** The client's thread, created on first use. */
  getOrCreateConversation(clientId: string): Promise<Conversation>;
  getConversation(id: string): Promise<Conversation | null>;
  /** Every client's thread, newest activity first (admin inbox). */
  listConversations(): Promise<ConversationSummary[]>;
  /** Oldest first. With `after` (an ISO timestamp) only newer messages. */
  listMessages(conversationId: string, after?: string): Promise<Message[]>;
  sendMessage(conversationId: string, sender: Profile, body: string): Promise<Message>;
  /** Stamps read_at on the other side's unread messages; returns how many. */
  markConversationRead(conversationId: string, viewerRole: Role): Promise<number>;
  /** Unread messages waiting for this person: their own thread for a
   *  client, every client's thread for an admin. */
  countUnreadMessages(viewer: Profile): Promise<number>;

  /* Brand assets */
  listAssets(clientId?: string): Promise<BrandAsset[]>;
  getAsset(id: string): Promise<BrandAsset | null>;
  /** Where the browser should PUT a not-yet-published file, or null when the
   *  store has no external storage and the file should be PUT to the portal. */
  createAssetUploadUrl(id: string, contentType: string): Promise<ContractUploadTarget | null>;
  putAssetUpload(id: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** Byte size of a finished upload, or null if it never landed. */
  confirmAssetUpload(id: string): Promise<{ byteSize: number } | null>;
  discardAssetUpload(id: string): Promise<void>;
  createAsset(input: NewAssetInput): Promise<BrandAsset>;
  deleteAsset(id: string): Promise<void>;
  /** File bytes for stores that keep them locally, or a short-lived URL. */
  openAsset(id: string): Promise<{ bytes: Uint8Array; contentType: string; fileName: string } | { url: string } | null>;
  setAssetCover(id: string, file: AvatarFile): Promise<BrandAsset>;
  /** Where the browser should PUT an original cover video, or null when the
   *  store has no external storage and the file should be PUT to the portal.
   *  The bytes are stored unchanged — nothing is transcoded. */
  createAssetCoverUploadUrl(id: string, objectName: string, contentType: string): Promise<ContractUploadTarget | null>;
  /** Holds a cover video until finalizeAssetCover, for stores without external storage. */
  stageAssetCoverUpload(id: string, objectName: string, file: AvatarFile): Promise<void>;
  /** Checks the uploaded video and makes it the card cover. */
  finalizeAssetCover(id: string, objectName: string): Promise<BrandAsset>;
  removeAssetCover(id: string): Promise<void>;
  getAssetCover(id: string): Promise<AvatarFile | null>;
  /** Cover bytes, or a short-lived URL when the file should stream from storage
   *  (videos — so a large original is not pulled through the app server). */
  openAssetCover(id: string): Promise<AvatarFile | { url: string } | null>;

  /* Invoices */
  listInvoices(clientId?: string): Promise<Invoice[]>;
  getInvoice(id: string): Promise<Invoice | null>;
  createInvoice(input: NewInvoiceInput): Promise<Invoice>;
  /** Sets how much of this invoice has been received. Capped at the total. */
  setInvoicePaid(id: string, paidCents: number): Promise<Invoice>;
  voidInvoice(id: string): Promise<void>;
}
