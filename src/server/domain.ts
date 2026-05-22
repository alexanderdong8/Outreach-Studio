export const FLOW_KEYS = {
  recruiterFollowUp: "recruiter-follow-up",
} as const;

export const DUPLICATE_SCOPES = ["sent-only", "surfaced-and-sent", "none"] as const;
export const RUN_STATUSES = ["discovered", "approved", "drafted", "scheduled", "sending", "sent", "failed"] as const;
export const CANDIDATE_STATUSES = ["discovered", "approved", "excluded"] as const;
export const DRAFT_STATUSES = ["drafted", "queued", "sent"] as const;
export const BATCH_MODES = ["send-now", "schedule"] as const;
export const BATCH_STATUSES = ["queued", "scheduled", "sending", "completed", "failed"] as const;
export const ATTEMPT_STATUSES = ["queued", "sending", "sent", "failed", "skipped_duplicate"] as const;

export type DuplicateScope = (typeof DUPLICATE_SCOPES)[number];
export type RunStatus = (typeof RUN_STATUSES)[number];
export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number];
export type DraftStatus = (typeof DRAFT_STATUSES)[number];
export type BatchMode = (typeof BATCH_MODES)[number];
export type BatchStatus = (typeof BATCH_STATUSES)[number];
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export type TitlePresetKey = "technical-and-campus" | "technical-only" | "campus-only";

export const TITLE_PRESET_OPTIONS: Record<TitlePresetKey, { label: string; titles: string[] }> = {
  "technical-and-campus": {
    label: "Technical + Campus",
    titles: [
      "Technical Recruiter",
      "University Recruiter",
      "Campus Recruiter",
      "Engineering Recruiter",
      "Software Engineering Recruiter",
      "University Recruiting Manager",
      "Technical Sourcing Recruiter",
    ],
  },
  "technical-only": {
    label: "Technical Only",
    titles: ["Technical Recruiter", "Engineering Recruiter", "Software Engineering Recruiter", "Technical Sourcing Recruiter"],
  },
  "campus-only": {
    label: "Campus Only",
    titles: ["University Recruiter", "Campus Recruiter", "University Recruiting Manager", "Early Careers Recruiter"],
  },
};

export type RecruiterCandidateRecord = {
  id: string;
  runId: string;
  userId: string;
  sourceProvider: string;
  sourceId: string | null;
  fullName: string;
  firstName: string;
  title: string;
  email: string;
  linkedinUrl: string | null;
  sourceUrl: string | null;
  confidence: number;
  providerPayload: Record<string, unknown>;
  status: CandidateStatus;
  surfacedAt: Date;
  approvedAt: Date | null;
  excludedReason: string | null;
};

export type ResumeAssetRecord = {
  id: string;
  userId: string;
  fileName: string;
  storagePath: string;
  contentType: string;
  fileSize: number;
  isDefault: boolean;
  createdAt: Date;
};

export type OutreachRunRecord = {
  id: string;
  userId: string;
  flowKey: string;
  companyName: string;
  companyKey: string;
  requestedCount: number;
  titlePreset: TitlePresetKey;
  duplicateScope: DuplicateScope;
  resumeAssetId: string | null;
  status: RunStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type DraftRecord = {
  id: string;
  runId: string;
  candidateId: string;
  subject: string;
  body: string;
  status: DraftStatus;
  manualEdited: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type SendBatchRecord = {
  id: string;
  runId: string;
  userId: string;
  mode: BatchMode;
  scheduledFor: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  status: BatchStatus;
  resumeAssetId: string | null;
  createdAt: Date;
};

export type SendAttemptRecord = {
  id: string;
  batchId: string;
  draftId: string;
  candidateId: string;
  gmailMessageId: string | null;
  status: AttemptStatus;
  errorMessage: string | null;
  sentAt: Date | null;
  createdAt: Date;
};

export type UserRecord = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  defaultResumeAssetId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ConnectedAccountRecord = {
  id: string;
  userId: string;
  provider: string;
  providerAccountId: string;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: Date | null;
  scope: string | null;
  tokenType: string | null;
  idToken: string | null;
  createdAt: Date;
  updatedAt: Date;
};
