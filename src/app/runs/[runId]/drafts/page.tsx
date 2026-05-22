import Link from "next/link";

import { submitSendBatchAction } from "@/app/actions";
import { AppNav } from "@/app/components/app-chrome";
import { getCurrentUserWithSenderStatus } from "@/server/current-user";
import { getOutreachRunForUser, getResumeAssetForUser, listDraftsForRun } from "@/server/repositories";

export const dynamic = "force-dynamic";

export default async function DraftReviewPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { user, isSenderConfigured } = await getCurrentUserWithSenderStatus();
  const { runId } = await params;
  const run = await getOutreachRunForUser(user.id, runId);

  if (!run) {
    return null;
  }

  const drafts = await listDraftsForRun(user.id, runId);
  const resume = run.resumeAssetId ? await getResumeAssetForUser(user.id, run.resumeAssetId) : null;

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav
          status={
            <span className={`status-pill${isSenderConfigured ? "" : " low"}`}>
              {isSenderConfigured ? "Queue ready" : "SMTP needed"}
            </span>
          }
        />

        <section className="hero-panel">
          <div className="hero-copy">
            <span className="eyebrow">Draft review</span>
            <h1 className="title compact">Edit every email before it enters the send queue.</h1>
            <p className="lead">
              This is the final approval gate. The subject line is fixed, each body remains editable, and the selected
              resume attaches to every approved email in this batch.
            </p>
          </div>
        </section>

        <form action={submitSendBatchAction} className="draft-grid">
          <input name="runId" type="hidden" value={runId} />

          <div className="dark-panel">
            <div className="editor-summary">
              <div className="stat-card">
                <strong>{drafts.length}</strong>
                <div className="muted">Drafts ready</div>
              </div>
              <div className="stat-card">
                <strong>{resume?.fileName ?? "No resume selected"}</strong>
                <div className="muted">Attachment</div>
              </div>
              <div className="stat-card">
                <strong>{run.companyName}</strong>
                <div className="muted">Company</div>
              </div>
            </div>
          </div>

          {drafts.map((draft) => (
            <article className="draft-card" key={draft.id}>
              <div className="run-row">
                <div>
                  <strong>{draft.candidateName}</strong>
                  <div className="draft-meta">
                    {draft.candidateTitle} / {draft.candidateEmail}
                  </div>
                </div>
                <label className="muted inline-check">
                  <input defaultChecked name="draftIds" type="checkbox" value={draft.id} />
                  Send this draft
                </label>
              </div>

              <div className="field stack-md">
                <label>Subject</label>
                <input readOnly value={draft.subject} />
              </div>

              <div className="field stack-md">
                <label htmlFor={`body_${draft.id}`}>Body</label>
                <textarea defaultValue={draft.body} id={`body_${draft.id}`} name={`body_${draft.id}`} />
              </div>
            </article>
          ))}

          <div className="content-panel">
            <div className="header-row">
              <div>
                <h2 className="section-title">Queue settings</h2>
                <p className="section-copy">
                  {isSenderConfigured
                    ? "Send now through the paced queue or schedule the batch for later."
                    : "Add SMTP settings to .env.local before queueing this batch."}
                </p>
              </div>
              <span className={`status-pill${isSenderConfigured ? "" : " low"}`}>
                {isSenderConfigured ? "Delivery enabled" : "Blocked"}
              </span>
            </div>

            <div className="grid stack-lg">
              <div className="field">
                <label htmlFor="sendMode">Send mode</label>
                <select defaultValue="send-now" disabled={!isSenderConfigured} id="sendMode" name="sendMode">
                  <option value="send-now">Send now in a paced queue</option>
                  <option value="schedule">Schedule for later</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="scheduledFor">Scheduled date and time</label>
                <input disabled={!isSenderConfigured} id="scheduledFor" name="scheduledFor" type="datetime-local" />
              </div>
            </div>
          </div>

          <div className="header-row">
            <Link className="ghost-button" href={`/runs/${runId}/contacts`}>
              Back to contacts
            </Link>
            {isSenderConfigured ? (
              <button className="primary-button" type="submit">
                Queue batch
              </button>
            ) : (
              <span className="muted">Add SMTP settings to .env.local to enable sending.</span>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}
