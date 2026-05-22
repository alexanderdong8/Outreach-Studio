import Link from "next/link";

import { AppNav } from "@/app/components/app-chrome";
import { requireCurrentUser } from "@/server/current-user";
import { getLatestBatchForRun, getOutreachRunForUser, listAttemptsForBatch } from "@/server/repositories";

export const dynamic = "force-dynamic";

export default async function RunStatusPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const user = await requireCurrentUser();
  const { runId } = await params;
  const run = await getOutreachRunForUser(user.id, runId);

  if (!run) {
    return null;
  }

  const batch = await getLatestBatchForRun(user.id, runId);
  const attempts = batch ? await listAttemptsForBatch(batch.id) : [];

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav status={<span className="status-pill">{run.status}</span>} />

        <section className="hero-panel">
          <div className="hero-copy">
            <span className="eyebrow">Send status</span>
            <h1 className="title compact">Track this outreach batch from queue to completion.</h1>
            <p className="lead">
              Immediate sends run through the paced SMTP queue. Scheduled batches wait for their timestamp and can be
              processed from the history page helper.
            </p>
          </div>
        </section>

        <section className="section-band tight">
          <div className="dark-panel">
            <div className="editor-summary">
              <div className="stat-card">
                <strong>{run.companyName}</strong>
                <div className="muted">Company</div>
              </div>
              <div className="stat-card">
                <strong>{batch?.status ?? "No batch yet"}</strong>
                <div className="muted">Latest batch</div>
              </div>
              <div className="stat-card">
                <strong>{attempts.length}</strong>
                <div className="muted">Attempts</div>
              </div>
            </div>
          </div>

          <div className="list-grid">
            {attempts.length === 0 ? (
              <div className="content-panel">
                <p className="muted">No send batch has been created yet for this run.</p>
              </div>
            ) : (
              attempts.map((attempt) => (
                <article className="list-card" key={attempt.id}>
                  <div className="run-row">
                    <div>
                      <strong>{attempt.candidateName}</strong>
                      <div className="candidate-meta">{attempt.candidateEmail}</div>
                    </div>
                    <span className={`status-pill${attempt.status === "failed" ? " low" : ""}`}>{attempt.status}</span>
                  </div>
                  <p className="section-copy">
                    {attempt.sentAt ? `Sent at ${attempt.sentAt.toLocaleString()}` : "Pending or failed"}
                    {attempt.errorMessage ? ` / ${attempt.errorMessage}` : ""}
                  </p>
                </article>
              ))
            )}
          </div>

          <div className="header-row">
            <Link className="ghost-button" href="/history">
              Back to history
            </Link>
            <Link className="secondary-button" href={`/runs/${runId}/drafts`}>
              Reopen drafts
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
