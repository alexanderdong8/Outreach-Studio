# Email Bot App Overview

## What This App Does

This app is a single-user outreach tool for sending recruiter follow-up emails at scale, with a required human review step before anything goes out.

The current version is built for one main workflow:

- Find recruiter contacts for a target company
- Draft personalized follow-up emails using a fixed SWE internship interest template
- Attach the user's resume
- Let the user review and edit every draft
- Send immediately or schedule the emails for later
- Track delivery results and outreach history

The app is currently hard-coded for one owner and one sender identity:

- Sender email comes from `APP_OWNER_EMAIL`
- Gmail sending uses SMTP credentials from environment variables
- Recruiter discovery uses the Apollo API
- App data is stored in PostgreSQL

## Core Product Behavior

The app is designed around a safety-first outreach flow:

- Nothing is sent automatically after contact discovery
- The user must explicitly review contacts before drafts are created
- The user must explicitly review or edit drafts before sending
- Sending is blocked unless SMTP is configured correctly
- Sent history is stored so the app can avoid resurfacing or resending to the same contacts unintentionally

## Main Pages

### `/`

This is the landing page.

It explains the app at a high level and shows the current sender configuration status. It is mainly a lightweight entry point that directs the user into the outreach flow.

Primary purpose:

- Confirm the app is ready to use
- Show the owner email / sender identity
- Link into the flow selection experience

### `/flows`

This is the flow selection dashboard.

Right now it exposes one flow:

- `Recruiter Follow-Up`

It also shows recent outreach runs and whether the app is currently ready to send email through SMTP.

Primary purpose:

- Choose which outreach workflow to run
- Reopen recent runs
- See whether sender configuration is ready

### `/outreach`

This is the recruiter outreach setup page.

The user configures a new outreach run here.

Inputs on this page include:

- Company name
- Number of recruiter contacts to find
- Recruiter title preset or targeting preference
- Duplicate filtering behavior
- Resume file selection or upload

Primary purpose:

- Start a run for one company
- Define how many recruiters to look for
- Choose the resume that will be attached to every email in that run

### `/runs/[runId]/contacts`

This is the recruiter review page.

After the app queries Apollo, it shows the discovered contacts here. The user can inspect each recruiter before deciding whether they should be included in draft generation.

Displayed recruiter details include:

- Name
- Title
- Email
- Source/provider
- Confidence or quality signal
- Public profile link when available

Primary purpose:

- Review discovered recruiters
- Remove weak or irrelevant contacts
- Approve the final set of people who should get drafts

### `/runs/[runId]/drafts`

This is the draft review and edit page.

Once recruiters are approved, the app generates one email draft per selected contact using the fixed follow-up template. The user can edit each email before sending.

This page also shows:

- The fixed subject line
- The attached resume for the run
- Whether SMTP is configured and ready
- Controls for send now or schedule later

Primary purpose:

- Review every outgoing message
- Make manual edits before delivery
- Queue immediate or scheduled sending

### `/runs/[runId]/status`

This is the send status page.

After a batch is queued, sent, or scheduled, this page shows the current state of the run and the delivery status for each email attempt.

Typical statuses include:

- `scheduled`
- `sending`
- `sent`
- `failed`
- `skipped_duplicate`

Primary purpose:

- Confirm whether the batch was queued correctly
- Inspect individual send results
- Surface failures without losing the rest of the batch

### `/history`

This is the outreach history page.

It provides a historical view of previous runs so the user can revisit old campaigns and avoid contacting the same people repeatedly by accident.

Primary purpose:

- Review previous outreach runs
- Inspect prior company targeting
- Reopen historical status details

## Main Flow

The app currently supports one end-to-end flow.

### 1. Start A Run

The user opens the recruiter follow-up flow and enters:

- the company name
- how many recruiters to find
- recruiter targeting preferences
- a resume to attach

### 2. Discover Recruiters

The app calls Apollo to resolve the organization and find likely recruiter contacts for the company.

The search is optimized for recruiter-style roles such as:

- technical recruiter
- campus recruiter
- university recruiter
- talent acquisition

The app filters out contacts that are missing usable email addresses or look too weak to send to.

### 3. Review Contacts

The user sees the discovered contacts and can remove any that should not receive outreach.

This step acts as the first approval gate.

### 4. Generate Drafts

The app creates one draft per approved recruiter using the fixed internship-interest template.

The template currently keeps:

- a fixed subject line
- the user's background and experience blurb
- company and recruiter name substitution
- the selected resume attachment

### 5. Edit Drafts

The user can manually adjust every draft before anything is sent.

This step acts as the second approval gate.

### 6. Send Now Or Schedule

If SMTP is configured, the user can:

- send the batch immediately
- schedule it for a future time

The queue processes one email at a time and records the result for each send attempt.

### 7. Track Results

The status page shows whether each email was sent successfully, failed, or was skipped for duplicate reasons.

## Email Template Behavior

The recruiter flow uses a fixed subject line:

`Continued Interest in SWE Internship — Alexander Dong`

The body is based on a fixed follow-up template and currently only personalizes the recruiter name and company name before the user edits it further.

## External Services

### Apollo API

Apollo is used to resolve companies, search recruiter-like people, and enrich results with email data.

Current design assumptions:

- Apollo is the primary contact discovery provider
- The app is optimized to avoid wasting credits
- Requested recruiter count is intentionally modest to fit free-tier or low-credit usage better

### Gmail SMTP

Outgoing mail is sent through Gmail SMTP using the configured owner email.

This means:

- the app does not support multiple sender accounts
- the app does not require Google OAuth login
- the app depends on a valid Gmail app password in the environment

### PostgreSQL

The database stores:

- outreach runs
- recruiter candidates
- generated drafts
- resume references
- send batches
- send attempts
- prior outreach history

## Current Constraints

- The app is currently single-user only
- The app currently supports one outreach flow
- SMTP must be configured before sending will work
- Recruiter discovery quality depends on Apollo's available company and people data
- Resume support is limited to the attachment flow designed for this app

## Future Extension Points

The app was structured so more outreach workflows can be added later.

Examples of future expansions:

- professor outreach
- alumni networking outreach
- different templates by company type
- more provider options beyond Apollo
- richer duplicate and follow-up logic

The existing flow-selection page is intended to become the home for those future workflows.
