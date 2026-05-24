import Link from "next/link";

import { generateDraftsAction } from "@/app/actions";
import { AppNav } from "@/app/components/app-chrome";
import { requireCurrentUser } from "@/server/current-user";
import { getOutreachRunForUser, listCandidatesForRun } from "@/server/repositories";
import { confidenceToLabel } from "@/server/utils";

export const dynamic = "force-dynamic";

export default async function ContactReviewPage({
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

  const candidates = await listCandidatesForRun(user.id, runId);

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav accountLabel={user.email} />

        <section className="hero-panel">
          <div className="hero-copy">
            <span className="eyebrow">Review contacts</span>
            <h1 className="title compact">Review contacts.</h1>
            <p className="lead">Select who should receive a draft.</p>
          </div>
        </section>

        <form action={generateDraftsAction} className="form-grid">
          <input name="runId" type="hidden" value={runId} />

          <div className="content-panel draft-summary-panel">
            <div className="stats-grid">
              <div className="stat-card">
                <strong>{candidates.length}</strong>
                <div className="muted">Discovered contacts</div>
              </div>
              <div className="stat-card">
                <strong>{run.requestedCount}</strong>
                <div className="muted">Requested</div>
              </div>
              <div className="stat-card">
                <strong>{run.companyName}</strong>
                <div className="muted">Company</div>
              </div>
            </div>
          </div>

          {candidates.length === 0 ? (
            <div className="content-panel">
              <p className="muted">
                No strong recruiter matches were found for {run.companyName}. Try spelling out the company name or
                starting a fresh outreach prompt.
              </p>
            </div>
          ) : (
            <div className="list-grid">
              {candidates.map((candidate) => {
                const confidenceLabel = confidenceToLabel(candidate.confidence);
                const pillClass =
                  confidenceLabel === "High"
                    ? "status-pill"
                    : confidenceLabel === "Medium"
                      ? "status-pill medium"
                      : "status-pill low";

                return (
                  <label className="list-card" htmlFor={candidate.id} key={candidate.id}>
                    <div className="run-row">
                      <div>
                        <strong>{candidate.fullName}</strong>
                        <div className="candidate-meta">
                          {candidate.title} / {candidate.email}
                        </div>
                      </div>
                      <span className={pillClass}>{confidenceLabel} confidence</span>
                    </div>

                    <div className="candidate-meta stack-sm">
                      {candidate.linkedinUrl ? (
                        <a href={candidate.linkedinUrl} rel="noreferrer" target="_blank">
                          LinkedIn
                        </a>
                      ) : (
                        <span>No LinkedIn link</span>
                      )}
                      {" / "}
                      {candidate.sourceUrl ? (
                        <a href={candidate.sourceUrl} rel="noreferrer" target="_blank">
                          Source
                        </a>
                      ) : (
                        <span>No source link</span>
                      )}
                    </div>

                    <div className="muted inline-check stack-sm">
                      <input defaultChecked id={candidate.id} name="candidateIds" type="checkbox" value={candidate.id} />
                      Include this recruiter in draft generation
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <div className="header-row">
            <Link className="ghost-button" href="/outreach">
              Start over
            </Link>
            {candidates.length > 0 ? (
              <button className="primary-button" type="submit">
                Generate drafts
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </main>
  );
}
