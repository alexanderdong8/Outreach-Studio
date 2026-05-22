"use client";

import Link from "next/link";
import { useState } from "react";

import type { TitlePresetKey } from "@/server/domain";

type TitlePresetOption = {
  key: TitlePresetKey;
  label: string;
};

type ResumeOption = {
  id: string;
  fileName: string;
  isDefault: boolean;
};

const suggestions: Array<{
  label: string;
  brief: string;
  preset: TitlePresetKey;
  count: number;
}> = [
  {
    label: "Technical recruiters",
    brief: "Find technical recruiters and software engineering recruiters who can help with SWE internship applications.",
    preset: "technical-only",
    count: 6,
  },
  {
    label: "Campus recruiters",
    brief: "Find campus, university, and early-career recruiters for undergraduate SWE internship outreach.",
    preset: "campus-only",
    count: 6,
  },
  {
    label: "Early careers",
    brief: "Find early-career, university recruiting, and technical recruiting contacts for a careful follow-up batch.",
    preset: "technical-and-campus",
    count: 8,
  },
];

export function RecruiterSetupComposer({
  isSenderConfigured,
  resumes,
  titlePresets,
}: {
  isSenderConfigured: boolean;
  resumes: ResumeOption[];
  titlePresets: TitlePresetOption[];
}) {
  const [brief, setBrief] = useState(suggestions[2].brief);
  const [selectedPreset, setSelectedPreset] = useState<TitlePresetKey>("technical-and-campus");
  const [requestedCount, setRequestedCount] = useState(6);
  const [activeSuggestion, setActiveSuggestion] = useState("Early careers");

  function applySuggestion(suggestion: (typeof suggestions)[number]) {
    setBrief(suggestion.brief);
    setSelectedPreset(suggestion.preset);
    setRequestedCount(suggestion.count);
    setActiveSuggestion(suggestion.label);
  }

  return (
    <>
      <section className="setup-shell">
        <div className="setup-heading">
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-ray" />
          </span>
          <span className="eyebrow">Recruiter follow-up</span>
          <h1 className="title">Who should Outreach Studio find?</h1>
          <p className="lead">
            Describe the people you want to reach. The advanced controls stay close by so the Hunter search remains
            precise and the review gates stay intact.
          </p>
        </div>

        <div className="composer-card">
          <label className="mini-label" htmlFor="targetBrief">
            Targeting brief
          </label>
          <div className="prompt-card">
            <textarea
              className="prompt-textarea"
              id="targetBrief"
              name="targetBrief"
              onChange={(event) => setBrief(event.target.value)}
              placeholder="Find people who recruit for software engineering internships..."
              value={brief}
            />
          </div>

          <div className="chip-row" aria-label="Targeting suggestions">
            {suggestions.map((suggestion) => (
              <button
                className={`chip-button${activeSuggestion === suggestion.label ? " active" : ""}`}
                key={suggestion.label}
                onClick={() => applySuggestion(suggestion)}
                type="button"
              >
                {suggestion.label}
              </button>
            ))}
          </div>

          <div className="advanced-panel">
            <div className="header-row">
              <div>
                <span className="mini-label">Required search details</span>
                <p className="section-copy">
                  {isSenderConfigured
                    ? "SMTP is configured, so approved drafts can be queued after review."
                    : "SMTP is missing, so this run can be prepared but not sent yet."}
                </p>
              </div>
              <span className={`status-pill${isSenderConfigured ? "" : " low"}`}>
                {isSenderConfigured ? "Delivery ready" : "Draft-only"}
              </span>
            </div>

            <div className="grid stack-lg">
              <div className="field">
                <label htmlFor="companyName">Company</label>
                <input id="companyName" name="companyName" placeholder="e.g. Palantir" required type="text" />
              </div>

              <div className="field">
                <label htmlFor="requestedCount">How many people to find</label>
                <input
                  id="requestedCount"
                  max={10}
                  min={1}
                  name="requestedCount"
                  onChange={(event) => setRequestedCount(Number(event.target.value))}
                  type="number"
                  value={requestedCount}
                />
              </div>

              <div className="field">
                <label htmlFor="titlePreset">Recruiter preset</label>
                <select
                  id="titlePreset"
                  name="titlePreset"
                  onChange={(event) => setSelectedPreset(event.target.value as TitlePresetKey)}
                  value={selectedPreset}
                >
                  {titlePresets.map((preset) => (
                    <option key={preset.key} value={preset.key}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="duplicateScope">Duplicate filter</label>
                <select defaultValue="sent-only" id="duplicateScope" name="duplicateScope">
                  <option value="sent-only">Exclude previously sent contacts</option>
                  <option value="surfaced-and-sent">Exclude all previously surfaced contacts</option>
                  <option value="none">Do not exclude prior history</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-band tight">
        <div className="content-panel">
          <div className="header-row">
            <div>
              <h2 className="section-title">Resume attachment</h2>
              <p className="section-copy">Pick a saved default or upload a fresh file for this run.</p>
            </div>
            <span className="status-pill">Required before send</span>
          </div>

          <div className="grid stack-lg">
            <div className="field">
              <label htmlFor="resumeAssetId">Saved resume</label>
              <select defaultValue="" id="resumeAssetId" name="resumeAssetId">
                <option value="">Use my current default</option>
                {resumes.map((resume) => (
                  <option key={resume.id} value={resume.id}>
                    {resume.fileName}
                    {resume.isDefault ? " (default)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="resume">Upload new resume</label>
              <input accept=".pdf,.doc,.docx" id="resume" name="resume" type="file" />
            </div>
          </div>

          <label className="muted inline-check stack-sm">
            <input name="makeDefaultResume" type="checkbox" />
            Make the uploaded file my default resume for future runs
          </label>
        </div>
      </section>

      <div className="header-row">
        <Link className="ghost-button" href="/flows">
          Back
        </Link>
        <button className="primary-button" type="submit">
          Find recruiters
        </button>
      </div>
    </>
  );
}
