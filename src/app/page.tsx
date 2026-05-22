import Link from "next/link";

import { AppNav } from "@/app/components/app-chrome";
import { getCurrentUserWithSenderStatus } from "@/server/current-user";

export const dynamic = "force-dynamic";

function HeroArtwork() {
  return (
    <div aria-label="Animated outreach path illustration" className="hero-art-card" role="img">
      <div className="hero-art-label">
        <strong>Review first</strong> / send only when ready
      </div>
      <svg className="hero-art-svg" viewBox="0 0 640 720">
        <circle className="draw-blob" cx="416" cy="168" r="72" />
        <path
          className="draw-line"
          d="M149 413 C180 268 238 292 220 407 C214 448 186 506 144 478 C96 445 144 284 234 319 C321 353 238 487 204 443 C174 404 232 336 313 357 C384 376 342 468 283 461 C242 456 245 410 286 397 C343 379 394 425 356 511 C327 579 303 624 337 654 C394 705 548 700 585 612 C621 526 563 489 507 482 C421 471 418 378 483 323 C536 278 539 212 617 185"
        />
        <path className="draw-line secondary" d="M120 158 C166 120 204 121 238 159 C272 198 292 198 329 165" />
        <g transform="translate(75 92)">
          <rect className="mail-node" height="74" rx="12" width="124" x="0" y="0" />
          <path className="mail-line" d="M22 24 L62 49 L102 24" />
          <path className="mail-line" d="M24 54 L48 38" />
          <path className="mail-line" d="M100 54 L76 38" />
        </g>
        <g transform="translate(430 512)">
          <rect className="mail-node" height="88" rx="14" width="142" x="0" y="0" />
          <path className="mail-line" d="M24 30 L71 59 L118 30" />
          <path className="mail-line" d="M27 66 L55 47" />
          <path className="mail-line" d="M115 66 L87 47" />
        </g>
      </svg>
    </div>
  );
}

export default async function HomePage() {
  const { user, isSenderConfigured, sender } = await getCurrentUserWithSenderStatus();

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav
          action={
            <Link className="primary-button" href="/flows/recruiter-follow-up/new">
              Start outreach
            </Link>
          }
          status={
            <span className={`status-pill${isSenderConfigured ? "" : " low"}`}>
              {isSenderConfigured ? "SMTP ready" : "SMTP needed"}
            </span>
          }
        />

        <section className="hero-panel">
          <div className="hero-grid">
            <div className="hero-copy">
              <span className="eyebrow">Personal outreach studio</span>
              <h1 className="title">Find the people you need.</h1>
              <p className="lead">
                Outreach Studio is a single-user, review-first workflow for internship follow-ups. It finds recruiter
                contacts, prepares drafts from your template, attaches your resume, and waits for your approval before
                anything leaves your Gmail.
              </p>

              <div className="prompt-card">
                <div className="prompt-row">
                  <input
                    aria-label="Outreach goal"
                    className="prompt-input"
                    defaultValue="Find technical and campus recruiters for my SWE internship follow-up."
                    readOnly
                  />
                  <Link className="primary-button" href="/flows/recruiter-follow-up/new">
                    Ask Studio
                  </Link>
                </div>
                <div className="chip-row" aria-label="Suggested outreach prompts">
                  <Link className="suggestion-chip" href="/flows/recruiter-follow-up/new">
                    Technical recruiters
                  </Link>
                  <Link className="suggestion-chip" href="/flows/recruiter-follow-up/new">
                    Campus recruiting
                  </Link>
                  <Link className="suggestion-chip" href="/flows/recruiter-follow-up/new">
                    Early careers
                  </Link>
                </div>
              </div>

              <div className="chip-row">
                <span className="status-pill">Owner: {user.email}</span>
                <span className={`status-pill${isSenderConfigured ? "" : " low"}`}>
                  {isSenderConfigured ? `Sending as ${sender.user}` : "Sender credentials missing"}
                </span>
              </div>
            </div>

            <HeroArtwork />
          </div>
        </section>

        <section className="section-band tight">
          <div className="workflow-steps">
            <article className="workflow-step">
              <span>01</span>
              <h3>Discover</h3>
              <p>Search Hunter for company-domain contacts that match recruiter and early-career roles.</p>
            </article>
            <article className="workflow-step">
              <span>02</span>
              <h3>Approve</h3>
              <p>Inspect names, titles, confidence, and source links before drafts are generated.</p>
            </article>
            <article className="workflow-step">
              <span>03</span>
              <h3>Send</h3>
              <p>Edit each message, attach your resume, and queue the batch only after final review.</p>
            </article>
          </div>
        </section>

        <section className="section-band">
          <div className="grid">
            <article className="feature-card">
              <span className="feature-kicker">Safety gate</span>
              <h2>No automatic sends</h2>
              <p className="section-copy">
                Contacts and drafts both require approval, so the app helps you move faster without losing judgment.
              </p>
            </article>
            <article className="feature-card">
              <span className="feature-kicker">Single sender</span>
              <h2>Your Gmail stays the source</h2>
              <p className="section-copy">
                SMTP credentials determine readiness. When they are missing, the app still prepares runs but blocks
                delivery.
              </p>
            </article>
            <article className="dark-panel">
              <span className="mini-label">Current sender</span>
              <h2 className="section-title stack-sm">
                {isSenderConfigured ? "Ready to queue" : "Draft-only mode"}
              </h2>
              <p className="section-copy">
                {isSenderConfigured
                  ? `Configured through ${sender.host}:${sender.port}.`
                  : "Add SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, and SMTP_PASS to .env.local to enable delivery."}
              </p>
            </article>
          </div>
        </section>
      </div>
    </main>
  );
}
