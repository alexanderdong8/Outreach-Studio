import Link from "next/link";

import { processScheduledBatchesAction } from "@/app/actions";
import { AppNav } from "@/app/components/app-chrome";
import { requireCurrentUser } from "@/server/current-user";
import { getLatestBatchForRun, listRunsForUser } from "@/server/repositories";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const user = await requireCurrentUser();
  const runs = await listRunsForUser(user.id);
  const batches = await Promise.all(runs.map((run) => getLatestBatchForRun(user.id, run.id)));

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav
          action={
            <form action={processScheduledBatchesAction}>
              <button className="secondary-button" type="submit">
                Process scheduled
              </button>
            </form>
          }
          status={<span className="status-pill">{runs.length} runs</span>}
        />

        <section className="hero-panel">
          <div className="hero-copy">
            <span className="eyebrow">History</span>
            <h1 className="title compact">Track outreach runs so duplicates stay out of your queue.</h1>
            <p className="lead">
              Every company run stores recruiter history, draft state, and the latest send batch so future searches can
              avoid contacts you have already surfaced or sent.
            </p>
          </div>
        </section>

        <section className="section-band tight">
          {runs.length === 0 ? (
            <div className="content-panel">
              <p className="muted">There is no outreach history yet.</p>
            </div>
          ) : (
            <div className="list-grid">
              {runs.map((run, index) => (
                <article className="list-card" key={run.id}>
                  <div className="run-row">
                    <div>
                      <h2 className="section-title">{run.companyName}</h2>
                      <p className="section-copy">
                        {run.requestedCount} requested / duplicate scope: {run.duplicateScope}
                      </p>
                    </div>
                    <span className="status-pill">{run.status}</span>
                  </div>
                  <p className="section-copy">
                    Latest batch: {batches[index]?.status ?? "none"}
                    {batches[index]?.scheduledFor ? ` / ${batches[index]?.scheduledFor.toLocaleString()}` : ""}
                  </p>
                  <div className="chip-row">
                    <Link className="secondary-button" href={`/runs/${run.id}/status`}>
                      View status
                    </Link>
                    <Link className="ghost-button" href={`/runs/${run.id}/contacts`}>
                      Contacts
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
