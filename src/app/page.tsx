import Link from "next/link";

import { AppNav } from "@/app/components/app-chrome";
import { getCurrentUserWithSenderStatus } from "@/server/current-user";

export const dynamic = "force-dynamic";

function HeroArtwork() {
  return (
    <div aria-label="Animated hand-drawn email illustration" className="hero-art-card email-art" role="img">
      <svg className="hero-art-svg" viewBox="0 0 720 560">
        <circle className="draw-blob email-stamp" cx="540" cy="132" r="66" />
        <path
          className="draw-line email-outline email-outline-echo one"
          d="M98 184 C99 146 133 130 186 130 L546 132 C599 133 629 154 626 188 L602 386 C599 407 574 414 520 414 L154 404 C118 403 97 385 98 354 Z"
        />
        <path
          className="draw-line email-outline email-outline-echo two"
          d="M101 179 C105 145 137 131 186 130 L546 132 C596 133 626 153 623 189 L600 388 C597 406 572 412 518 412 L155 402 C120 401 100 384 101 355 Z"
        />
        <path
          className="draw-line email-outline email-outline-main"
          d="M100 182 C102 146 136 130 186 130 L546 132 C598 133 628 154 625 188 L601 387 C598 407 572 413 518 413 L155 403 C120 402 98 385 100 355 Z"
        />
        <path className="draw-line email-fold" d="M107 190 C173 242 252 297 348 352 C437 298 522 241 616 190" />
        <path className="draw-line email-fold email-fold-echo" d="M106 192 C175 245 251 296 348 350 C438 300 524 240 617 191" />
        <path className="draw-line email-fold secondary" d="M100 356 C183 340 270 338 348 352 C431 372 512 394 594 404" />
        <path className="draw-line email-trail" d="M185 76 C249 33 329 45 370 90 C397 120 391 157 352 175 C302 198 238 167 254 126 C266 94 313 89 342 111" />
      </svg>
    </div>
  );
}

export default async function HomePage() {
  const { user } = await getCurrentUserWithSenderStatus();

  return (
    <main className="page-shell landing-shell">
      <div className="page-frame landing-frame">
        <AppNav accountLabel={user.email} />

        <section className="hero-panel landing-hero">
          <div className="hero-grid">
            <div className="hero-copy">
              <span className="eyebrow">Personal outreach studio</span>
              <h1 className="title landing-title">Find the people you need.</h1>
              <p className="lead landing-lead">Find recruiters or other people at a company, review the list, and send when ready.</p>

              <div className="prompt-card hero-prompt-preview">
                <div className="hero-prompt-line">Need 3 product managers at Meta in Seattle</div>
                <Link className="primary-button" href="/outreach">
                  Start Outreach
                </Link>
              </div>

            </div>

            <HeroArtwork />
          </div>
        </section>

        <section className="section-band tight">
          <div className="workflow-steps">
            <article className="workflow-step">
              <span>01</span>
              <h3>Prompt</h3>
              <p>Describe the company, people target, and optional location.</p>
            </article>
            <article className="workflow-step">
              <span>02</span>
              <h3>Review</h3>
              <p>Keep only the contacts you want.</p>
            </article>
            <article className="workflow-step">
              <span>03</span>
              <h3>Queue</h3>
              <p>Edit drafts before queueing.</p>
            </article>
          </div>
        </section>
      </div>
    </main>
  );
}
