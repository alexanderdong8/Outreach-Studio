import { firstRow, query, withTransaction } from "@/server/db/client";
import type {
  DraftRecord,
  DuplicateScope,
  OutreachRunRecord,
  RecruiterCandidateRecord,
  SendAttemptRecord,
  SendBatchRecord,
  TitlePresetKey,
} from "@/server/domain";
import { FLOW_KEYS } from "@/server/domain";

type RunRow = {
  id: string;
  user_id: string;
  flow_key: string;
  company_name: string;
  company_key: string;
  requested_count: number;
  title_preset: TitlePresetKey;
  duplicate_scope: DuplicateScope;
  resume_asset_id: string | null;
  status: OutreachRunRecord["status"];
  created_at: Date;
  updated_at: Date;
};

type CandidateRow = {
  id: string;
  run_id: string;
  user_id: string;
  source_provider: string;
  source_id: string | null;
  full_name: string;
  first_name: string;
  title: string;
  email: string;
  linkedin_url: string | null;
  source_url: string | null;
  confidence: string;
  provider_payload: Record<string, unknown>;
  status: RecruiterCandidateRecord["status"];
  surfaced_at: Date;
  approved_at: Date | null;
  excluded_reason: string | null;
};

type DraftRow = {
  id: string;
  run_id: string;
  candidate_id: string;
  subject: string;
  body: string;
  status: DraftRecord["status"];
  manual_edited: boolean;
  created_at: Date;
  updated_at: Date;
};

type BatchRow = {
  id: string;
  run_id: string;
  user_id: string;
  mode: SendBatchRecord["mode"];
  scheduled_for: Date | null;
  started_at: Date | null;
  completed_at: Date | null;
  status: SendBatchRecord["status"];
  resume_asset_id: string | null;
  created_at: Date;
};

type AttemptRow = {
  id: string;
  batch_id: string;
  draft_id: string;
  candidate_id: string;
  gmail_message_id: string | null;
  status: SendAttemptRecord["status"];
  error_message: string | null;
  sent_at: Date | null;
  created_at: Date;
};

type AttemptWithCandidateRow = AttemptRow & {
  candidate_name: string;
  candidate_email: string;
};

type DraftWithCandidateRow = DraftRow & {
  candidate_email: string;
  candidate_name: string;
  candidate_title: string;
  attempt_id?: string;
};

function mapRun(row: RunRow): OutreachRunRecord {
  return {
    id: row.id,
    userId: row.user_id,
    flowKey: row.flow_key,
    companyName: row.company_name,
    companyKey: row.company_key,
    requestedCount: row.requested_count,
    titlePreset: row.title_preset,
    duplicateScope: row.duplicate_scope,
    resumeAssetId: row.resume_asset_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCandidate(row: CandidateRow): RecruiterCandidateRecord {
  return {
    id: row.id,
    runId: row.run_id,
    userId: row.user_id,
    sourceProvider: row.source_provider,
    sourceId: row.source_id,
    fullName: row.full_name,
    firstName: row.first_name,
    title: row.title,
    email: row.email,
    linkedinUrl: row.linkedin_url,
    sourceUrl: row.source_url,
    confidence: Number(row.confidence),
    providerPayload: row.provider_payload,
    status: row.status,
    surfacedAt: row.surfaced_at,
    approvedAt: row.approved_at,
    excludedReason: row.excluded_reason,
  };
}

function mapDraft(row: DraftRow): DraftRecord {
  return {
    id: row.id,
    runId: row.run_id,
    candidateId: row.candidate_id,
    subject: row.subject,
    body: row.body,
    status: row.status,
    manualEdited: row.manual_edited,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapBatch(row: BatchRow): SendBatchRecord {
  return {
    id: row.id,
    runId: row.run_id,
    userId: row.user_id,
    mode: row.mode,
    scheduledFor: row.scheduled_for,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    status: row.status,
    resumeAssetId: row.resume_asset_id,
    createdAt: row.created_at,
  };
}

function mapAttempt(row: AttemptRow): SendAttemptRecord {
  return {
    id: row.id,
    batchId: row.batch_id,
    draftId: row.draft_id,
    candidateId: row.candidate_id,
    gmailMessageId: row.gmail_message_id,
    status: row.status,
    errorMessage: row.error_message,
    sentAt: row.sent_at,
    createdAt: row.created_at,
  };
}

export async function createOutreachRun(input: {
  userId: string;
  companyName: string;
  companyKey: string;
  requestedCount: number;
  titlePreset: TitlePresetKey;
  duplicateScope: DuplicateScope;
  resumeAssetId: string | null;
}) {
  const result = await query<RunRow>(
    `INSERT INTO outreach_runs (
       user_id, flow_key, company_name, company_key, requested_count, title_preset, duplicate_scope, resume_asset_id, status
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'discovered')
     RETURNING id, user_id, flow_key, company_name, company_key, requested_count, title_preset, duplicate_scope, resume_asset_id, status, created_at, updated_at`,
    [
      input.userId,
      FLOW_KEYS.recruiterFollowUp,
      input.companyName,
      input.companyKey,
      input.requestedCount,
      input.titlePreset,
      input.duplicateScope,
      input.resumeAssetId,
    ],
  );

  return mapRun(result.rows[0]);
}

export async function updateRunStatus(runId: string, status: OutreachRunRecord["status"]) {
  const result = await query<RunRow>(
    `UPDATE outreach_runs
     SET status = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, user_id, flow_key, company_name, company_key, requested_count, title_preset, duplicate_scope, resume_asset_id, status, created_at, updated_at`,
    [runId, status],
  );

  return mapRun(result.rows[0]);
}

export async function getOutreachRunForUser(userId: string, runId: string) {
  const result = await query<RunRow>(
    `SELECT id, user_id, flow_key, company_name, company_key, requested_count, title_preset, duplicate_scope, resume_asset_id, status, created_at, updated_at
     FROM outreach_runs
     WHERE id = $1 AND user_id = $2`,
    [runId, userId],
  );

  const row = firstRow(result);
  return row ? mapRun(row) : null;
}

export async function listRunsForUser(userId: string) {
  const result = await query<RunRow>(
    `SELECT id, user_id, flow_key, company_name, company_key, requested_count, title_preset, duplicate_scope, resume_asset_id, status, created_at, updated_at
     FROM outreach_runs
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );

  return result.rows.map(mapRun);
}

export async function listPreviouslySeenEmails(userId: string, companyKey: string, duplicateScope: DuplicateScope) {
  if (duplicateScope === "none") {
    return new Set<string>();
  }

  const seenEmails = new Set<string>();

  if (duplicateScope === "surfaced-and-sent") {
    const surfacedResult = await query<{ email: string }>(
      `SELECT DISTINCT rc.email
       FROM recruiter_candidates rc
       JOIN outreach_runs r ON r.id = rc.run_id
       WHERE rc.user_id = $1 AND r.company_key = $2`,
      [userId, companyKey],
    );

    for (const row of surfacedResult.rows) {
      seenEmails.add(row.email.toLowerCase());
    }
  }

  const sentResult = await query<{ email: string }>(
    `SELECT DISTINCT rc.email
     FROM send_attempts sa
     JOIN recruiter_candidates rc ON rc.id = sa.candidate_id
     JOIN send_batches sb ON sb.id = sa.batch_id
     JOIN outreach_runs r ON r.id = sb.run_id
     WHERE sb.user_id = $1 AND r.company_key = $2 AND sa.status = 'sent'`,
    [userId, companyKey],
  );

  for (const row of sentResult.rows) {
    seenEmails.add(row.email.toLowerCase());
  }

  return seenEmails;
}

export async function insertRecruiterCandidates(
  runId: string,
  userId: string,
  sourceProvider: string,
  candidates: Array<{
    sourceId: string | null;
    fullName: string;
    firstName: string;
    title: string;
    email: string;
    linkedinUrl: string | null;
    sourceUrl: string | null;
    confidence: number;
    providerPayload: Record<string, unknown>;
  }>,
) {
  if (candidates.length === 0) {
    return [] as RecruiterCandidateRecord[];
  }

  return withTransaction(async (client) => {
    const inserted: RecruiterCandidateRecord[] = [];

    for (const candidate of candidates) {
      const result = await client.query<CandidateRow>(
        `INSERT INTO recruiter_candidates (
           run_id, user_id, source_provider, source_id, full_name, first_name, title, email, linkedin_url, source_url, confidence, provider_payload, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'discovered')
         RETURNING id, run_id, user_id, source_provider, source_id, full_name, first_name, title, email, linkedin_url, source_url, confidence, provider_payload, status, surfaced_at, approved_at, excluded_reason`,
        [
          runId,
          userId,
          sourceProvider,
          candidate.sourceId,
          candidate.fullName,
          candidate.firstName,
          candidate.title,
          candidate.email,
          candidate.linkedinUrl,
          candidate.sourceUrl,
          candidate.confidence,
          JSON.stringify(candidate.providerPayload),
        ],
      );

      inserted.push(mapCandidate(result.rows[0]));
    }

    return inserted;
  });
}

export async function listCandidatesForRun(userId: string, runId: string) {
  const result = await query<CandidateRow>(
    `SELECT id, run_id, user_id, source_provider, source_id, full_name, first_name, title, email, linkedin_url, source_url, confidence, provider_payload, status, surfaced_at, approved_at, excluded_reason
     FROM recruiter_candidates
     WHERE user_id = $1 AND run_id = $2
     ORDER BY confidence DESC, surfaced_at ASC`,
    [userId, runId],
  );

  return result.rows.map(mapCandidate);
}

export async function updateCandidateSelections(runId: string, selectedCandidateIds: string[]) {
  const selectedSet = new Set(selectedCandidateIds);

  return withTransaction(async (client) => {
    const candidatesResult = await client.query<CandidateRow>(
      `SELECT id, run_id, user_id, source_provider, source_id, full_name, first_name, title, email, linkedin_url, source_url, confidence, provider_payload, status, surfaced_at, approved_at, excluded_reason
       FROM recruiter_candidates
       WHERE run_id = $1`,
      [runId],
    );

    const approved: RecruiterCandidateRecord[] = [];

    for (const row of candidatesResult.rows) {
      if (selectedSet.has(row.id)) {
        const result = await client.query<CandidateRow>(
          `UPDATE recruiter_candidates
           SET status = 'approved', approved_at = NOW(), excluded_reason = NULL
           WHERE id = $1
           RETURNING id, run_id, user_id, source_provider, source_id, full_name, first_name, title, email, linkedin_url, source_url, confidence, provider_payload, status, surfaced_at, approved_at, excluded_reason`,
          [row.id],
        );
        approved.push(mapCandidate(result.rows[0]));
      } else {
        await client.query(
          `UPDATE recruiter_candidates
           SET status = 'excluded', excluded_reason = 'Removed in contact review'
           WHERE id = $1`,
          [row.id],
        );
      }
    }

    return approved;
  });
}

export async function upsertDraftsForApprovedCandidates(
  runId: string,
  candidates: RecruiterCandidateRecord[],
  builder: (candidate: RecruiterCandidateRecord) => { subject: string; body: string },
) {
  if (candidates.length === 0) {
    return [] as DraftRecord[];
  }

  return withTransaction(async (client) => {
    const drafts: DraftRecord[] = [];

    for (const candidate of candidates) {
      const draft = builder(candidate);
      const result = await client.query<DraftRow>(
        `INSERT INTO email_drafts (run_id, candidate_id, subject, body, status, manual_edited)
         VALUES ($1, $2, $3, $4, 'drafted', FALSE)
         ON CONFLICT (candidate_id)
         DO UPDATE SET
           subject = EXCLUDED.subject,
           body = EXCLUDED.body,
           status = 'drafted',
           manual_edited = FALSE,
           updated_at = NOW()
         RETURNING id, run_id, candidate_id, subject, body, status, manual_edited, created_at, updated_at`,
        [runId, candidate.id, draft.subject, draft.body],
      );
      drafts.push(mapDraft(result.rows[0]));
    }

    return drafts;
  });
}

export async function listDraftsForRun(userId: string, runId: string) {
  const result = await query<DraftWithCandidateRow>(
    `SELECT
        d.id, d.run_id, d.candidate_id, d.subject, d.body, d.status, d.manual_edited, d.created_at, d.updated_at,
        rc.email AS candidate_email,
        rc.full_name AS candidate_name,
        rc.title AS candidate_title
     FROM email_drafts d
     JOIN recruiter_candidates rc ON rc.id = d.candidate_id
     JOIN outreach_runs r ON r.id = d.run_id
     WHERE r.user_id = $1 AND d.run_id = $2
     ORDER BY d.created_at ASC`,
    [userId, runId],
  );

  return result.rows.map((row) => ({
    ...mapDraft(row),
    candidateEmail: row.candidate_email,
    candidateName: row.candidate_name,
    candidateTitle: row.candidate_title,
  }));
}

export async function updateDraftContent(
  runId: string,
  updates: Array<{ draftId: string; subject: string; body: string }>,
) {
  if (updates.length === 0) {
    return;
  }

  await withTransaction(async (client) => {
    for (const update of updates) {
      await client.query(
        `UPDATE email_drafts
         SET subject = $2, body = $3, manual_edited = TRUE, updated_at = NOW()
         WHERE id = $1 AND run_id = $4`,
        [update.draftId, update.subject, update.body, runId],
      );
    }
  });
}

export async function createSendBatch(input: {
  runId: string;
  userId: string;
  mode: SendBatchRecord["mode"];
  scheduledFor: Date | null;
  resumeAssetId: string | null;
  draftIds: string[];
}) {
  return withTransaction(async (client) => {
    const batchResult = await client.query<BatchRow>(
      `INSERT INTO send_batches (run_id, user_id, mode, scheduled_for, status, resume_asset_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, run_id, user_id, mode, scheduled_for, started_at, completed_at, status, resume_asset_id, created_at`,
      [
        input.runId,
        input.userId,
        input.mode,
        input.scheduledFor,
        input.mode === "schedule" ? "scheduled" : "queued",
        input.resumeAssetId,
      ],
    );

    const batch = mapBatch(batchResult.rows[0]);

    for (const draftId of input.draftIds) {
      const draftLookup = await client.query<{ candidate_id: string }>(
        "SELECT candidate_id FROM email_drafts WHERE id = $1 AND run_id = $2",
        [draftId, input.runId],
      );

      const candidateId = draftLookup.rows[0]?.candidate_id;

      if (!candidateId) {
        continue;
      }

      await client.query(
        `INSERT INTO send_attempts (batch_id, draft_id, candidate_id, status)
         VALUES ($1, $2, $3, 'queued')`,
        [batch.id, draftId, candidateId],
      );
    }

    return batch;
  });
}

export async function getBatchForUser(userId: string, batchId: string) {
  const result = await query<BatchRow>(
    `SELECT id, run_id, user_id, mode, scheduled_for, started_at, completed_at, status, resume_asset_id, created_at
     FROM send_batches
     WHERE id = $1 AND user_id = $2`,
    [batchId, userId],
  );

  const row = firstRow(result);
  return row ? mapBatch(row) : null;
}

export async function getLatestBatchForRun(userId: string, runId: string) {
  const result = await query<BatchRow>(
    `SELECT id, run_id, user_id, mode, scheduled_for, started_at, completed_at, status, resume_asset_id, created_at
     FROM send_batches
     WHERE run_id = $1 AND user_id = $2
     ORDER BY created_at DESC
     LIMIT 1`,
    [runId, userId],
  );

  const row = firstRow(result);
  return row ? mapBatch(row) : null;
}

export async function listAttemptsForBatch(batchId: string) {
  const result = await query<AttemptWithCandidateRow>(
    `SELECT
        sa.id, sa.batch_id, sa.draft_id, sa.candidate_id, sa.gmail_message_id, sa.status, sa.error_message, sa.sent_at, sa.created_at,
        rc.full_name AS candidate_name,
        rc.email AS candidate_email
     FROM send_attempts sa
     JOIN recruiter_candidates rc ON rc.id = sa.candidate_id
     WHERE sa.batch_id = $1
     ORDER BY sa.created_at ASC`,
    [batchId],
  );

  return result.rows.map((row) => ({
    ...mapAttempt(row),
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
  }));
}

export async function markBatchStarted(batchId: string) {
  await query("UPDATE send_batches SET status = 'sending', started_at = NOW() WHERE id = $1", [batchId]);
}

export async function markBatchCompleted(batchId: string, status: SendBatchRecord["status"]) {
  await query("UPDATE send_batches SET status = $2, completed_at = NOW() WHERE id = $1", [batchId, status]);
}

export async function markAttemptStatus(input: {
  attemptId: string;
  status: SendAttemptRecord["status"];
  gmailMessageId?: string | null;
  errorMessage?: string | null;
}) {
  await query(
    `UPDATE send_attempts
     SET status = $2,
         gmail_message_id = COALESCE($3, gmail_message_id),
         error_message = $4,
         sent_at = CASE WHEN $2 = 'sent' THEN NOW() ELSE sent_at END
     WHERE id = $1`,
    [input.attemptId, input.status, input.gmailMessageId ?? null, input.errorMessage ?? null],
  );
}

export async function listQueuedDraftsForBatch(batchId: string) {
  const result = await query<DraftWithCandidateRow>(
    `SELECT
        d.id, d.run_id, d.candidate_id, d.subject, d.body, d.status, d.manual_edited, d.created_at, d.updated_at,
        rc.email AS candidate_email,
        rc.full_name AS candidate_name,
        rc.title AS candidate_title,
        sa.id AS attempt_id
     FROM send_attempts sa
     JOIN email_drafts d ON d.id = sa.draft_id
     JOIN recruiter_candidates rc ON rc.id = sa.candidate_id
     WHERE sa.batch_id = $1
     ORDER BY sa.created_at ASC`,
    [batchId],
  );

  return result.rows.map((row) => ({
    attemptId: row.attempt_id!,
    candidateEmail: row.candidate_email,
    candidateName: row.candidate_name,
    candidateTitle: row.candidate_title,
    ...mapDraft(row),
  }));
}

export async function listDueScheduledBatches() {
  const result = await query<BatchRow>(
    `SELECT id, run_id, user_id, mode, scheduled_for, started_at, completed_at, status, resume_asset_id, created_at
     FROM send_batches
     WHERE status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= NOW()
     ORDER BY scheduled_for ASC`,
  );

  return result.rows.map(mapBatch);
}
