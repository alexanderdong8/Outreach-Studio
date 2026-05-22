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
        <AppNav status={<span className="status-pill">{run.companyName}</span>} />

        <section className="hero-panel">
          <div className="hero-copy">
            <span className="eyebrow">Review contacts</span>
            <h1 className="title compact">Confirm the recruiters before any drafts are created.</h1>
            <p className="lead">
              This is the first approval gate. Keep the contacts that look relevant, remove weak matches, then generate
              drafts only for the people you want to email.
            </p>
          </div>
        </section>

        <form action={generateDraftsAction} className="form-grid">
          <input name="runId" type="hidden" value={runId} />

          <div className="dark-panel">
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
                <strong>{run.duplicateScope}</strong>
                <div className="muted">Duplicate filter</div>
              </div>
            </div>
          </div>

          {candidates.length === 0 ? (
            <div className="content-panel">
              <p className="muted">
                No sendable contacts were found for this run. Try a broader company query or adjust the recruiter title
                preset.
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
            <Link className="ghost-button" href="/flows/recruiter-follow-up/new">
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
