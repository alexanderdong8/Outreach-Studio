"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { discoverRecruitersWithHunter } from "@/server/hunter";
import { requireCurrentUser } from "@/server/current-user";
import { buildRecruiterFollowUpDraft } from "@/server/recruiter-flow";
import {
  createOutreachRun,
  createSendBatch,
  getBatchForUser,
  getOutreachRunForUser,
  getUserById,
  insertRecruiterCandidates,
  listPreviouslySeenEmails,
  updateCandidateSelections,
  updateDraftBodies,
  updateRunStatus,
  upsertDraftsForApprovedCandidates,
} from "@/server/repositories";
import { processBatch, processDueScheduledBatches } from "@/server/send-queue";
import { saveResumeForUser } from "@/server/storage";
import { getSmtpReadiness } from "@/server/smtp";
import type { DuplicateScope, TitlePresetKey } from "@/server/domain";
import { normalizeCompanyName } from "@/server/utils";

const runSchema = z.object({
  companyName: z.string().min(1),
  targetBrief: z.string().optional(),
  requestedCount: z.coerce.number().int().min(1).max(10),
  titlePreset: z.enum(["technical-and-campus", "technical-only", "campus-only"]),
  duplicateScope: z.enum(["sent-only", "surfaced-and-sent", "none"]),
  resumeAssetId: z.string().optional(),
  makeDefaultResume: z.boolean().optional(),
});

function parseScheduleTimestamp(raw: FormDataEntryValue | null) {
  if (typeof raw !== "string" || !raw) {
    return null;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

export async function createRecruiterRunAction(formData: FormData) {
  const currentUser = await requireCurrentUser();
  const user = await getUserById(currentUser.id);

  if (!user) {
    throw new Error("User record not found.");
  }

  const parsed = runSchema.parse({
    companyName: formData.get("companyName"),
    targetBrief: formData.get("targetBrief") || undefined,
    requestedCount: formData.get("requestedCount"),
    titlePreset: formData.get("titlePreset"),
    duplicateScope: formData.get("duplicateScope"),
    resumeAssetId: formData.get("resumeAssetId") || undefined,
    makeDefaultResume: formData.get("makeDefaultResume") === "on",
  });

  const uploadedResume = formData.get("resume");
  let resumeAssetId = parsed.resumeAssetId ?? user.defaultResumeAssetId ?? null;

  if (uploadedResume instanceof File && uploadedResume.size > 0) {
    const savedResume = await saveResumeForUser({
      userId: currentUser.id,
      file: uploadedResume,
      makeDefault: parsed.makeDefaultResume ?? false,
    });
    resumeAssetId = savedResume.id;
  }

  const companyKey = normalizeCompanyName(parsed.companyName);
  const run = await createOutreachRun({
    userId: currentUser.id,
    companyName: parsed.companyName,
    companyKey,
    requestedCount: parsed.requestedCount,
    titlePreset: parsed.titlePreset as TitlePresetKey,
    duplicateScope: parsed.duplicateScope as DuplicateScope,
    resumeAssetId,
  });

  const excludedEmails = await listPreviouslySeenEmails(currentUser.id, companyKey, parsed.duplicateScope as DuplicateScope);
  const recruiters = await discoverRecruitersWithHunter({
    company: parsed.companyName,
    titlePreset: parsed.titlePreset as TitlePresetKey,
    requestedCount: parsed.requestedCount,
    excludedEmails,
  });

  await insertRecruiterCandidates(run.id, currentUser.id, "hunter", recruiters);
  revalidatePath("/flows");
  redirect(`/runs/${run.id}/contacts`);
}

export async function generateDraftsAction(formData: FormData) {
  const currentUser = await requireCurrentUser();
  const runId = String(formData.get("runId") ?? "");
  const selectedCandidateIds = formData.getAll("candidateIds").map(String);

  if (!runId || selectedCandidateIds.length === 0) {
    redirect(`/runs/${runId}/contacts`);
  }

  const run = await getOutreachRunForUser(currentUser.id, runId);

  if (!run) {
    throw new Error("Outreach run not found.");
  }

  const approved = await updateCandidateSelections(runId, selectedCandidateIds);
  await upsertDraftsForApprovedCandidates(runId, approved, (candidate) =>
    buildRecruiterFollowUpDraft({
      recruiterName: candidate.firstName,
      company: run.companyName,
    }),
  );

  await updateRunStatus(runId, "drafted");
  redirect(`/runs/${runId}/drafts`);
}

export async function submitSendBatchAction(formData: FormData) {
  const currentUser = await requireCurrentUser();
  const runId = String(formData.get("runId") ?? "");
  const selectedDraftIds = formData.getAll("draftIds").map(String);
  const sendMode = String(formData.get("sendMode") ?? "send-now");
  const scheduledFor = parseScheduleTimestamp(formData.get("scheduledFor"));

  if (!runId || selectedDraftIds.length === 0) {
    redirect(`/runs/${runId}/drafts`);
  }

  const run = await getOutreachRunForUser(currentUser.id, runId);

  if (!run) {
    throw new Error("Outreach run not found.");
  }

  if (!getSmtpReadiness().isConfigured) {
    throw new Error("Configure SMTP in .env.local before queueing a batch.");
  }

  const updates: Array<{ draftId: string; body: string }> = [];

  for (const [key, value] of formData.entries()) {
    if (key.startsWith("body_") && typeof value === "string") {
      updates.push({
        draftId: key.replace("body_", ""),
        body: value,
      });
    }
  }

  await updateDraftBodies(runId, updates);

  const batch = await createSendBatch({
    runId,
    userId: currentUser.id,
    mode: sendMode === "schedule" ? "schedule" : "send-now",
    scheduledFor: sendMode === "schedule" ? scheduledFor : null,
    resumeAssetId: run.resumeAssetId,
    draftIds: selectedDraftIds,
  });

  if (sendMode === "schedule") {
    await updateRunStatus(runId, "scheduled");
  } else {
    await updateRunStatus(runId, "sending");
    await processBatch(batch.id, currentUser.id);
    const completedBatch = await getBatchForUser(currentUser.id, batch.id);
    await updateRunStatus(runId, completedBatch?.status === "failed" ? "failed" : "sent");
  }

  revalidatePath(`/runs/${runId}/status`);
  redirect(`/runs/${runId}/status`);
}

export async function processScheduledBatchesAction() {
  await requireCurrentUser();
  await processDueScheduledBatches();
  revalidatePath("/history");
  redirect("/history");
}
