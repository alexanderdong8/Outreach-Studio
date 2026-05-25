"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireCurrentUser } from "@/server/current-user";
import { DEFAULT_DUPLICATE_SCOPE, DEFAULT_TITLE_PRESET, parseSearchPrompt } from "@/server/outreach-request";
import { discoverPeopleForOutreach } from "@/server/people-search";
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
  updateDraftContent,
  updateRunStatus,
  upsertDraftsForApprovedCandidates,
} from "@/server/repositories";
import { processBatch, processDueScheduledBatches } from "@/server/send-queue";
import { saveResumeForUser } from "@/server/storage";
import { getSmtpReadiness } from "@/server/smtp";
import type { DuplicateScope, TitlePresetKey } from "@/server/domain";
import { normalizeCompanyName } from "@/server/utils";

const runSchema = z.object({
  flowType: z.literal("people").optional(),
  prompt: z.string().min(1),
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

  const parsed = runSchema.safeParse({
    flowType: formData.get("flowType") || undefined,
    prompt: formData.get("prompt"),
    resumeAssetId: formData.get("resumeAssetId") || undefined,
    makeDefaultResume: formData.get("makeDefaultResume") === "on",
  });

  if (!parsed.success) {
    redirect(
      `/outreach?error=${encodeURIComponent("Describe who you want, like “recruiters at Google in New York” or “I need 3 product managers at Meta”.")}`,
    );
  }

  let request: Awaited<ReturnType<typeof parseSearchPrompt>>;
  try {
    request = await parseSearchPrompt(parsed.data.prompt);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Describe who you want, like “recruiters at Google in New York” or “I need 3 product managers at Meta”.";
    redirect(`/outreach?error=${encodeURIComponent(message)}`);
  }

  const uploadedResume = formData.get("resume");
  let resumeAssetId = parsed.data.resumeAssetId ?? user.defaultResumeAssetId ?? null;

  if (uploadedResume instanceof File && uploadedResume.size > 0) {
    const savedResume = await saveResumeForUser({
      userId: currentUser.id,
      file: uploadedResume,
      makeDefault: parsed.data.makeDefaultResume ?? false,
    });
    resumeAssetId = savedResume.id;
  }

  const titlePreset: TitlePresetKey = DEFAULT_TITLE_PRESET;
  const duplicateScope: DuplicateScope = DEFAULT_DUPLICATE_SCOPE;
  const companyKey = normalizeCompanyName(request.companyName);
  const run = await createOutreachRun({
    userId: currentUser.id,
    companyName: request.companyName,
    companyKey,
    requestedCount: request.requestedCount,
    titlePreset,
    duplicateScope,
    resumeAssetId,
  });

  const excludedEmails = await listPreviouslySeenEmails(currentUser.id, companyKey, duplicateScope);
  let candidates;
  try {
    candidates = await discoverPeopleForOutreach({
      companyName: request.companyName,
      excludedEmails,
      locationQuery: request.locationQuery,
      requestedCount: request.requestedCount,
      roleQuery: request.roleQuery,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed. Try another company or prompt.";
    redirect(`/outreach?error=${encodeURIComponent(message)}`);
  }

  await insertRecruiterCandidates(run.id, currentUser.id, "hunter-pdl", candidates);
  revalidatePath("/outreach");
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

  const draftUpdates = new Map<string, { subject?: string; body?: string }>();

  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") {
      continue;
    }

    if (key.startsWith("subject_")) {
      const draftId = key.replace("subject_", "");
      draftUpdates.set(draftId, {
        ...draftUpdates.get(draftId),
        subject: value,
      });
    }

    if (key.startsWith("body_")) {
      const draftId = key.replace("body_", "");
      draftUpdates.set(draftId, {
        ...draftUpdates.get(draftId),
        body: value,
      });
    }
  }

  await updateDraftContent(
    runId,
    selectedDraftIds
      .map((draftId) => {
        const update = draftUpdates.get(draftId);
        return update?.subject !== undefined && update.body !== undefined
          ? {
              draftId,
              subject: update.subject,
              body: update.body,
            }
          : null;
      })
      .filter((update): update is { draftId: string; subject: string; body: string } => update !== null),
  );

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
