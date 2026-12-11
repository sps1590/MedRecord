# MedRecord

**Live:** https://medrecord-app.vercel.app

Scan pathology lab reports with your phone or PC, keep every result in one place, and see how each test changes over time.

- **Scan:** take a photo, upload images or a PDF. The report is read **inside your browser** (pdf.js for digital PDFs, Tesseract OCR for photos and scans), so it is free and nothing is sent to an AI service.
- **Review:** every reading opens in an editor before it is saved. High/Low is worked out from the printed reference range and recalculates as you edit.
- **Records:** all results sorted by test type, test name, then date and time. Filter by hospital, patient, date or flagged results; switch oldest/newest first; export CSV or Excel.
- **Trends:** a chart and history table for each test (one line per unit, so mg/dL and mmol/L are never mixed).
- **Works everywhere:** bottom tab bar on phones, icon rail on tablets, sidebar on PCs. Light and dark theme. Installable as an app (PWA).

> MedRecord keeps records; it is not medical advice. Automatic reading can make mistakes, so always check against the original report.

## Stack

Next.js 16.5 (App Router, Cache Components, `proxy.ts`), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Supabase (Postgres, Auth, Storage) through `@supabase/ssr`, recharts, tesseract.js, pdf.js, write-excel-file, papaparse, Vitest.

## Run it locally

1. Install Node.js 20.9 or newer, then install packages:

   ```powershell
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in your Supabase project's URL and **publishable** key (Project Settings → API). Never put the secret/service-role key in this app.

3. Start the dev server and open http://localhost:3000:

   ```powershell
   npm run dev
   ```

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`.

## Set up the database

The whole schema is in [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql): tables `reports` and `test_results`, row-level security (each user sees only their own rows), triggers, per-user limits (1,000 reports, 150 results per report), the `save_report` / `update_report` / `delete_my_account` functions, and the private `report-scans` storage bucket with per-user folder policies.

Apply it with the Supabase CLI (`npx supabase link` then `npx supabase db push`) or paste it into the SQL editor. Then, in **Authentication → Sign In / Providers → Email**, turn **Confirm email** off (Supabase's built-in email service only delivers to your own team).

## Deploy

The app is built for Vercel (`vercel.json` pins the Mumbai region, next to a Supabase project in `ap-south-1`). Add the two variables from `.env.example` to the Vercel project for Production, Preview and Development, then deploy. Pushing to `main` redeploys when the GitHub repo is connected.

## Project layout

```
src/
  app/(auth)/        sign in, sign up, server actions
  app/(app)/         Home, Scan, Records, Trends, Settings (signed-in area)
  app/privacy/       public privacy notice
  components/        app shell, review editor, charts, history drawer, shadcn/ui
  lib/extract/       on-device reading: PDF text, image clean-up, OCR, report parser, test dictionary
  lib/data/          sorting, filtering, export, uploads, save/update/delete
  lib/supabase/      browser, server and proxy clients
  proxy.ts           refreshes the session and guards signed-in pages
supabase/migrations/ database schema
docs/SPEC.md         the full specification
```

## Free-plan notes

- Supabase pauses a free project after about a week without activity; restore it from the dashboard.
- Vercel's Hobby plan is for non-commercial use.
- There are no password-reset emails. A signed-in user can change their password in Settings.
- Anyone can create an account. As the database owner you can technically see stored data; tell users so (the privacy notice does).
