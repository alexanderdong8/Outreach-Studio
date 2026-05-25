# Email Bot App Overview

## What This App Does

This app is a single-user outreach tool for finding company contacts and sending follow-up emails at scale, with a required human review step before anything goes out.

The current version is built for one main workflow:

- Find recruiter or company-people contacts for a target company
- Draft personalized follow-up emails using a fixed SWE internship interest template
- Attach the user's resume
- Let the user review and edit every draft
- Send immediately or schedule the emails for later
- Track delivery results and outreach history

The app is currently hard-coded for one owner and one sender identity:

- Sender email comes from `APP_OWNER_EMAIL`
- Gmail sending uses SMTP credentials from environment variables
- People discovery uses People Data Labs plus Hunter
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

- `People Search`

It also redirects into the outreach entry point while preserving older links.

Primary purpose:

- Choose which outreach workflow to run
- Reopen recent runs
- See whether sender configuration is ready

### `/outreach`

This is the company-people outreach setup page.

The user configures a new outreach run here.

Inputs on this page include:

- natural-language company people search prompt
- optional role target in the prompt
- optional location target in the prompt
- resume upload

Primary purpose:

- Start a run for one company
- Define how many people to look for
- Choose the resume that will be attached to every email in that run

### `/runs/[runId]/contacts`

This is the people review page.

After the app queries People Data Labs and verifies email with Hunter, it shows the discovered contacts here. The user can inspect each person before deciding whether they should be included in draft generation.

Displayed contact details include:

- Name
- Title
- Email
- Source/provider
- Confidence or quality signal
- LinkedIn profile link from the candidate name

Primary purpose:

- Review discovered people
- Remove weak or irrelevant contacts
- Approve the final set of people who should get drafts

### `/runs/[runId]/drafts`

This is the draft review and edit page.

Once contacts are approved, the app generates one email draft per selected contact using the fixed follow-up template. The user can edit each email before sending.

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

The user opens the outreach flow and enters:

- a natural-language prompt describing the company, people target, and optional location
- a resume to attach

### 2. Discover People

The app calls People Data Labs to find likely people at the company, then uses Hunter to find and verify work emails.

If the prompt does not specify a role, the search defaults to recruiter-style roles such as:

- technical recruiter
- campus recruiter
- university recruiter
- talent acquisition

The app filters out contacts that are missing LinkedIn profiles, missing work emails, or failing strict Hunter validation.

### 3. Review Contacts

The user sees the discovered contacts and can remove any that should not receive outreach.

This step acts as the first approval gate.

### 4. Generate Drafts

The app creates one draft per approved contact using the fixed internship-interest template.

The template currently keeps:

- a fixed subject line
- the user's background and experience blurb
- company and person name substitution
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

### People Data Labs

People Data Labs is used to discover people at a company, filter by role and location, and retrieve LinkedIn profile data.

Current design assumptions:

- People Data Labs is the primary person discovery provider
- The app is optimized to avoid wasting credits
- Requested people count is intentionally modest to fit free-tier or low-credit usage better

### Hunter API

Hunter is used to find and verify work emails for the shortlisted people, and only `valid` results are surfaced in the outreach list.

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
- Search quality depends on People Data Labs discovery quality and Hunter email coverage
- Resume support is limited to the attachment flow designed for this app

## Future Extension Points

The app was structured so more outreach workflows can be added later.

Examples of future expansions:

- professor outreach
- alumni networking outreach
- different templates by company type
- more provider options beyond PDL and Hunter
- richer duplicate and follow-up logic

The existing flow-selection page is intended to become the home for those future workflows.
