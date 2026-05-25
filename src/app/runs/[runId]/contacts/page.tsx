import Link from "next/link";

import { generateDraftsAction } from "@/app/actions";
import { AppNav } from "@/app/components/app-chrome";
import { requireCurrentUser } from "@/server/current-user";
import { getOutreachRunForUser, listCandidatesForRun } from "@/server/repositories";
import { confidenceToLabel, getCandidateCompany, getCandidateLocation, getCandidateVerificationStatus } from "@/server/utils";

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
            <span className="eyebrow">Review people</span>
            <h1 className="title compact">Review the people who matched your search.</h1>
            <p className="lead">Open LinkedIn, keep the strongest contacts, then generate drafts for the people you want.</p>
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
                People may have been found, but no contacts with both LinkedIn and a Hunter-valid work email were
                available for {run.companyName}. Try another role, location, or company prompt.
              </p>
            </div>
          ) : (
            <div className="list-grid">
              {candidates.map((candidate) => {
                const confidenceLabel = confidenceToLabel(candidate.confidence);
                const location = getCandidateLocation(candidate.providerPayload);
                const company = getCandidateCompany(candidate.providerPayload) ?? run.companyName;
                const verification = getCandidateVerificationStatus(candidate.providerPayload);
                const pillClass =
                  confidenceLabel === "High"
                    ? "status-pill"
                    : confidenceLabel === "Medium"
                      ? "status-pill medium"
                      : "status-pill low";

                return (
                  <article className="list-card compact-candidate-card" key={candidate.id}>
                    <div className="run-row">
                      <div className="candidate-main">
                        {candidate.linkedinUrl ? (
                          <a className="candidate-name-link" href={candidate.linkedinUrl} rel="noreferrer" target="_blank">
                            {candidate.fullName}
                          </a>
                        ) : (
                          <strong>{candidate.fullName}</strong>
                        )}
                        <div className="candidate-detail-line">
                          {candidate.title} / {company}
                          {location ? ` / ${location}` : ""}
                        </div>
                        <div className="candidate-detail-line">
                          {candidate.email}
                          {verification ? ` / ${verification}` : ""}
                        </div>
                      </div>
                      <span className={pillClass}>{confidenceLabel} confidence</span>
                    </div>

                    <div className="compact-candidate-footer">
                      <div className="candidate-meta">
                        <span className="status-pill medium">{candidate.sourceProvider}</span>
                        {candidate.sourceUrl ? (
                          <a href={candidate.sourceUrl} rel="noreferrer" target="_blank">
                            Source
                          </a>
                        ) : null}
                      </div>
                      <label className="muted inline-check">
                        <input defaultChecked id={candidate.id} name="candidateIds" type="checkbox" value={candidate.id} />
                        Include this person
                      </label>
                    </div>
                  </article>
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
