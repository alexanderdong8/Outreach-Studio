import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { expandCompanyAlias, parseOutreachPrompt } from "@/server/outreach-request";
import { RECRUITER_FOLLOW_UP_SUBJECT, buildRecruiterFollowUpDraft } from "@/server/recruiter-flow";
import { normalizeCompanyName } from "@/server/utils";

describe("buildRecruiterFollowUpDraft", () => {
  it("keeps the exact fixed subject and substitutes the recruiter and company", () => {
    const draft = buildRecruiterFollowUpDraft({
      recruiterName: "Maya",
      company: "Stripe",
    });

    assert.equal(draft.subject, RECRUITER_FOLLOW_UP_SUBJECT);
    assert.match(draft.body, /Hi Maya!/);
    assert.match(draft.body, /I recently applied for the Stripe SWE internship/);
    assert.match(draft.body, /I would genuinely love for the opportunity to work at Stripe/);
    assert.match(draft.body, /Have a great day,\nAlexander Dong/);
  });
});

describe("normalizeCompanyName", () => {
  it("builds a stable duplicate-detection key", () => {
    assert.equal(normalizeCompanyName("  The Trade Desk, Inc. "), "the-trade-desk-inc");
    assert.equal(normalizeCompanyName("Palantir Technologies"), "palantir-technologies");
  });
});

describe("parseOutreachPrompt", () => {
  it("defaults to ten recruiters when no count is provided", () => {
    assert.deepEqual(parseOutreachPrompt("Find recruiters at Google"), {
      companyName: "Google",
      requestedCount: 10,
      prompt: "Find recruiters at Google",
    });
  });

  it("extracts explicit counts and preserves canonical company names", () => {
    assert.deepEqual(parseOutreachPrompt("Find 6 recruiters at Meta"), {
      companyName: "Meta",
      requestedCount: 6,
      prompt: "Find 6 recruiters at Meta",
    });
  });

  it("expands short aliases like VW before discovery", () => {
    assert.equal(expandCompanyAlias("vw"), "Volkswagen");
  });

  it("throws when a company cannot be identified", () => {
    assert.throws(() => parseOutreachPrompt("find recruiters"), /which company/i);
  });
});
