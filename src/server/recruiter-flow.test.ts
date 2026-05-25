import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { expandCompanyAlias, parseSearchPrompt } from "@/server/outreach-request";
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

describe("parseSearchPrompt", () => {
  it("defaults to three recruiters when no count is provided", async () => {
    assert.deepEqual(await parseSearchPrompt("Find recruiters at Google"), {
      companyName: "Google",
      locationQuery: null,
      requestedCount: 3,
      prompt: "Find recruiters at Google",
      roleQuery: "recruiters",
      searchType: "people",
    });
  });

  it("extracts explicit counts and location", async () => {
    assert.deepEqual(await parseSearchPrompt("Find 6 recruiters at Meta in New York"), {
      companyName: "Meta",
      locationQuery: "New York",
      requestedCount: 6,
      prompt: "Find 6 recruiters at Meta in New York",
      roleQuery: "recruiters",
      searchType: "people",
    });
  });

  it("supports company-first recruiter phrasing", async () => {
    assert.deepEqual(await parseSearchPrompt("Find 10 Google recruiters"), {
      companyName: "Google",
      locationQuery: null,
      requestedCount: 10,
      prompt: "Find 10 Google recruiters",
      roleQuery: "recruiters",
      searchType: "people",
    });
  });

  it("supports company-first multi-word role phrasing", async () => {
    assert.deepEqual(await parseSearchPrompt("Find Google product managers"), {
      companyName: "Google",
      locationQuery: null,
      requestedCount: 3,
      prompt: "Find Google product managers",
      roleQuery: "product managers",
      searchType: "people",
    });
  });

  it("supports non-recruiter role searches", async () => {
    assert.deepEqual(await parseSearchPrompt("Find software engineers at Stripe in Seattle"), {
      companyName: "Stripe",
      locationQuery: "Seattle",
      requestedCount: 3,
      prompt: "Find software engineers at Stripe in Seattle",
      roleQuery: "software engineers",
      searchType: "people",
    });
  });

  it("supports looser natural language prompts", async () => {
    assert.deepEqual(await parseSearchPrompt("Can you help me find three recruiters for OpenAI based in NYC please"), {
      companyName: "OpenAI",
      locationQuery: "New York",
      requestedCount: 3,
      prompt: "Can you help me find three recruiters for OpenAI based in NYC please",
      roleQuery: "recruiters",
      searchType: "people",
    });
  });

  it("expands short aliases like VW before discovery", () => {
    assert.equal(expandCompanyAlias("vw"), "Volkswagen");
  });

  it("throws when a company cannot be identified", async () => {
    await assert.rejects(() => parseSearchPrompt("find recruiters"), /which company/i);
  });
});
