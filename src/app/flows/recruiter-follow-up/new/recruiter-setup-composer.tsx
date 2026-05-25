"use client";

import { useRef, useState } from "react";

export function RecruiterSetupComposer({
  errorMessage,
}: {
  errorMessage?: string | null;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [prompt, setPrompt] = useState("");
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState("");

  function clearUploadedFile() {
    setUploadedFileName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function openFilePicker() {
    fileInputRef.current?.click();
    setAttachmentsOpen(false);
  }

  return (
    <section className="setup-shell outreach-shell">
      {errorMessage ? (
        <div className="error-banner" role="alert">
          {errorMessage}
        </div>
      ) : null}

      <div className="composer-card outreach-composer-card">
        <label className="sr-only" htmlFor="prompt">
          Outreach prompt
        </label>

        <div className="attachment-chip-row" aria-live="polite">
          {uploadedFileName ? (
            <button className="attachment-chip" onClick={clearUploadedFile} type="button">
              {uploadedFileName}
              <span aria-hidden="true">x</span>
            </button>
          ) : null}
        </div>

        <div className="chat-composer-shell">
          <textarea
            className="chat-composer-input"
            id="prompt"
            name="prompt"
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Need 3 recruiters at Google in New York"
            value={prompt}
          />

          <div className="chat-composer-footer">
            <div className="chat-composer-actions">
              <div className="composer-attach-control">
                <button
                  aria-expanded={attachmentsOpen}
                  aria-label="Add attachment"
                  className="composer-plus-button"
                  onClick={() => setAttachmentsOpen((open) => !open)}
                  type="button"
                >
                  +
                </button>

                {attachmentsOpen ? (
                  <div className="attachment-menu" role="menu">
                    <button className="attachment-menu-item" onClick={openFilePicker} role="menuitem" type="button">
                      Attach file
                    </button>
                  </div>
                ) : null}
              </div>
              <span className="inline-note">Try recruiters, PMs, engineers, or any people search with an optional location.</span>
            </div>

            <button className="primary-button" type="submit">
              Find people
            </button>
          </div>
        </div>

        <input
          accept=".pdf,.doc,.docx"
          className="sr-only"
          id="resume"
          name="resume"
          onChange={(event) => setUploadedFileName(event.target.files?.[0]?.name ?? "")}
          ref={fileInputRef}
          tabIndex={-1}
          type="file"
        />
      </div>

      <div className="flow-selector-shell">
        <label className="sr-only" htmlFor="flowType">
          Flow
        </label>
        <select defaultValue="people" id="flowType" name="flowType">
          <option value="people">People search</option>
        </select>
        <div className="flow-selector-caption">Flow</div>
      </div>
    </section>
  );
}
