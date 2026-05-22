import Link from "next/link";

import { AppNav } from "@/app/components/app-chrome";
import { getCurrentUserWithSenderStatus } from "@/server/current-user";
import { FLOW_DEFINITIONS } from "@/server/recruiter-flow";
import { listRunsForUser } from "@/server/repositories";

export const dynamic = "force-dynamic";

export default async function FlowsPage() {
  const { user, isSenderConfigured, sender } = await getCurrentUserWithSenderStatus();
  const runs = await listRunsForUser(user.id);

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav
          action={
            <Link className="primary-button" href="/flows/recruiter-follow-up/new">
              New run
            </Link>
          }
          status={
            <span className={`status-pill${isSenderConfigured ? "" : " low"}`}>
              {isSenderConfigured ? `SMTP: ${sender.user}` : "SMTP needed"}
            </span>
          }
        />

        <section className="hero-panel">
          <div className="hero-copy">
            <span className="eyebrow">Flow selection</span>
            <h1 className="title compact">Choose the outreach workflow you want to run.</h1>
            <p className="lead">
              V1 is focused on recruiter follow-up: discover contacts, approve the people, edit the drafts, and queue
              the send only after review. More flows can live here later without changing the safety model.
            </p>
          </div>
        </section>

        <section className="section-band tight">
          <div className="grid">
            {FLOW_DEFINITIONS.map((flow) => (
              <article className="feature-card" key={flow.key}>
                <span className="feature-kicker">{flow.eyebrow}</span>
                <h2>{flow.title}</h2>
                <p className="section-copy">{flow.description}</p>
                <div className="chip-row">
                  <Link className="primary-button" href="/flows/recruiter-follow-up/new">
                    Start this flow
                  </Link>
                </div>
              </article>
            ))}

            <aside className="dark-panel">
              <span className="mini-label">Sender status</span>
              <h2 className="section-title stack-sm">
                {isSenderConfigured ? "Ready for reviewed sends" : "Preparation mode"}
              </h2>
              <p className="section-copy">
                {isSenderConfigured
                  ? "Reviewed drafts can move into the paced SMTP queue."
                  : "Runs can still be discovered and drafted while sender credentials are missing."}
              </p>
            </aside>
          </div>
        </section>

        <section className="section-band">
          <div className="section-heading">
            <span className="eyebrow">Recent work</span>
            <h2 className="section-title">Reopen a company run.</h2>
            <p className="section-copy">Recent runs keep contact review, drafts, and send status close together.</p>
          </div>

          <div className="list-grid">
            {runs.length === 0 ? (
              <div className="content-panel">
                <p className="muted">No runs yet. Start with the recruiter follow-up flow above.</p>
              </div>
            ) : (
              runs.slice(0, 6).map((run) => (
                <article className="list-card" key={run.id}>
                  <div className="run-row">
                    <div>
                      <strong>{run.companyName}</strong>
                      <p className="section-copy">
                        Requested {run.requestedCount} recruiter{run.requestedCount === 1 ? "" : "s"} /{" "}
                        {run.titlePreset}
                      </p>
                    </div>
                    <span className="status-pill">{run.status}</span>
                  </div>
                  <div className="chip-row">
                    <Link className="secondary-button" href={`/runs/${run.id}/contacts`}>
                      Open contacts
                    </Link>
                    <Link className="ghost-button" href={`/runs/${run.id}/status`}>
                      View status
                    </Link>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
