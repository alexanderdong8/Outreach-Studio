import { sendOwnerSmtpMessage } from "@/server/smtp";
import {
  getBatchForUser,
  getOutreachRunForUser,
  getResumeAssetForUser,
  getUserById,
  listDueScheduledBatches,
  listQueuedDraftsForBatch,
  markAttemptStatus,
  markBatchCompleted,
  markBatchStarted,
  updateRunStatus,
} from "@/server/repositories";
import { loadResumeContent } from "@/server/storage";
import { wait } from "@/server/utils";

export async function processBatch(batchId: string, userId: string) {
  const batch = await getBatchForUser(userId, batchId);

  if (!batch) {
    throw new Error("Send batch not found.");
  }

  const user = await getUserById(userId);
  const run = await getOutreachRunForUser(userId, batch.runId);

  if (!user || !run) {
    throw new Error("Unable to resolve the batch context.");
  }

  const drafts = await listQueuedDraftsForBatch(batch.id);
  const resumeAsset = batch.resumeAssetId ? await getResumeAssetForUser(userId, batch.resumeAssetId) : null;
  const resumeContent = resumeAsset ? await loadResumeContent(resumeAsset) : null;

  await markBatchStarted(batch.id);

  let hasFailure = false;

  for (const draft of drafts) {
    try {
      await markAttemptStatus({
        attemptId: draft.attemptId,
        status: "sending",
      });

      const smtpMessageId = await sendOwnerSmtpMessage({
        to: draft.candidateEmail,
        subject: draft.subject,
        body: draft.body,
        attachment:
          resumeAsset && resumeContent
            ? {
                fileName: resumeAsset.fileName,
                contentType: resumeAsset.contentType,
                content: resumeContent,
              }
            : undefined,
      });

      await markAttemptStatus({
        attemptId: draft.attemptId,
        status: "sent",
        gmailMessageId: smtpMessageId,
      });

      await wait(1500);
    } catch (error) {
      hasFailure = true;
      await markAttemptStatus({
        attemptId: draft.attemptId,
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Unknown SMTP error",
      });
    }
  }

  const finalStatus = hasFailure ? "failed" : "completed";
  await markBatchCompleted(batch.id, finalStatus);
  await updateRunStatus(run.id, hasFailure ? "failed" : "sent");
}

export async function processDueScheduledBatches() {
  const batches = await listDueScheduledBatches();

  for (const batch of batches) {
    await processBatch(batch.id, batch.userId);
  }

  return batches.length;
}
