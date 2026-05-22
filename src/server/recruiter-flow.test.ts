import assert from "node:assert/strict";
import { describe, it } from "node:test";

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
