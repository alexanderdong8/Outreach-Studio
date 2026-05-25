# Email Bot

PDL-plus-Hunter outreach app built with Next.js, owner-only Gmail SMTP sending, and Postgres-backed history.

## Run The App

1. Install dependencies:

```powershell
npm install
```

2. Create your local env file:

```powershell
Copy-Item .env.example .env.local
```

3. Fill in these values in `.env.local`:
   - `DATABASE_URL`
   - `APP_OWNER_EMAIL`
   - `APP_OWNER_NAME`
   - `PDL_API_KEY`
   - `HUNTER_API_KEY`
   - `SMTP_HOST`
   - `SMTP_PORT`
   - `SMTP_SECURE`
   - `SMTP_USER`
   - `SMTP_PASS`

4. Apply the database schema:

```powershell
npm run db:push
```

5. Start the app:

```powershell
npm run dev
```

6. Open the local app:

```text
http://localhost:3000
```

## Typical First-Time Setup

- Use your Supabase Postgres connection string for `DATABASE_URL`.
- Set `APP_OWNER_EMAIL` to the Gmail address you want all emails to send from.
- Set `SMTP_USER` to that same Gmail address.
- Set `SMTP_PASS` to a Gmail app password, not your normal Gmail password.
- If `SMTP_PASS` is blank, drafting will work but sending will stay blocked.

## What V1 Does

- Owner-only Gmail SMTP sending with an app password
- Company-people discovery through People Data Labs plus Hunter email finding and verification
- Contact review before draft generation
- Editable outreach drafts after people discovery
- Resume attachment per run with optional remembered default
- Immediate queued sending or scheduled sending
- Outreach history so duplicate contacts can be filtered on future runs

## Local Setup

1. Copy `.env.example` to `.env.local`.
2. Fill in PDL, Hunter, Postgres, and Gmail SMTP credentials.
3. Apply the schema with `npm run db:push`.
4. Start the app with `npm run dev`.

## Gmail SMTP

- Set `SMTP_HOST=smtp.gmail.com`
- Set `SMTP_PORT=465`
- Set `SMTP_SECURE=true`
- Set `SMTP_USER` to the same address as `APP_OWNER_EMAIL`
- Set `SMTP_PASS` to a Gmail app password, not your normal Gmail password

## Scheduled Sends

- Immediate sends are processed directly in the app flow.
- Scheduled sends are processed by `POST /api/jobs/process-scheduled`.
- In production, point a cron or background worker at that route and pass `x-job-secret` when `JOB_SECRET` is configured.

## Useful Commands

```powershell
npm run dev
npm run db:push
npm run typecheck
npm run lint
npm run build
```
