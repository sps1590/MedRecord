# Report Store: build progress

This file is the hand-off between work sessions. The full requirements are in
`docs/SPEC.md`. A session that resumes the build reads both files, continues
from the first unchecked box, and ticks boxes as it finishes them.

## Status

**DONE** (2026-12-11). Live at https://medrecord-app.vercel.app

## Fixed facts (fill in as they become known)

| Item | Value |
|---|---|
| Project folder | `Downloads\projects\reportstore` on the build PC |
| Supabase project | `reportstore` (ref `mmejvrnaakgpqxzpntfu`, ap-south-1, free) |
| Supabase URL | https://mmejvrnaakgpqxzpntfu.supabase.co |
| GitHub repo | https://github.com/sps1590/MedRecord (public, chosen by the owner) |
| Vercel project | `reportstore` (region bom1) |
| Live URL | https://medrecord-app.vercel.app (Vercel project `medrecord`; the old reportstore.vercel.app redirects here) |
| Auto-resume task | `reportstore-resume` (scheduled task, hourly). Disable it when Status is DONE |

## Checklist

### 1. Setup
- [x] Next.js 16.5 project created (TypeScript, Tailwind 4, ESLint, App Router, `src/`)
- [x] Git repo initialised in the project folder (branch `main`)
- [x] Auto-resume scheduled task created
- [x] Spec completed (`docs/SPEC.md`, copy in Downloads)

### 2. Sign-ins
- [x] GitHub access: not needed through the GitHub CLI; the push used the saved Git Credential Manager sign-in
- [x] Vercel CLI signed in (`npx vercel whoami`)
- [x] Supabase connector connected

### 3. App foundation
- [x] Dependencies installed
- [x] shadcn/ui initialised, theme tokens, fonts
- [x] App shell: Home, Scan, Records, Trends, Settings tabs (bottom bar on phone, rail on tablet, sidebar on PC)
- [x] Supabase clients (browser, server, proxy) and auth pages (sign in, sign up, sign out)

### 4. Database (Supabase)
- [x] Migration written: `supabase/migrations/0001_init.sql`
- [x] Project created (free plan, region ap-south-1)
- [x] Migration applied
- [x] Email confirmation turned off (checked: mailer_autoconfirm true)
- [x] Security advisor: one intended warning (delete_my_account is SECURITY DEFINER so users can delete their own account; it only touches the caller)
- [x] `.env.local` written (URL + publishable key only)

### 5. Extraction engine (`src/lib/extract/`)
- [x] Test dictionary + categories
- [x] Value / reference-range / flag parsing
- [x] Date / time / hospital detection
- [x] Line parser
- [x] PDF text-layer reader + PDF-page OCR fallback
- [x] Image preprocessing + Tesseract OCR
- [x] Unit tests passing (`npm test`)

### 6. Screens
- [x] Scan tab: upload / camera, progress, review-and-edit, save
- [x] Records tab: grouped & sorted table, filters, edit, delete
- [x] Trends tab: per-test history table + chart (one line per unit)
- [x] Export: CSV + Excel
- [x] Settings: password, theme, export, delete data/account, install help
- [x] Home: summary, recent reports, flagged results
- [x] PWA manifest + icons, privacy page, error/404/loading screens

### 7. Ship
- [x] Lint, type check, tests (39), production build all pass
- [x] Pushed to the owner's public repo https://github.com/sps1590/MedRecord
- [x] Vercel project deployed to production with env vars
- [x] Vercel connected to GitHub for auto-deploy (pushes to `main` deploy to production)

### 8. Verify
- [x] RLS isolation test (user A cannot read user B), run in a rolled-back transaction
- [x] Browser check: phone, tablet, desktop sizes (2026-12-11, built-in browser; retested on the production build)
- [x] Sample-report OCR check (made-up data only): all 13 tests and the header read from a clean and a tilted image
- [x] README written with run / deploy instructions
- [x] Status set to DONE and auto-resume task disabled

## Notes for a resuming session
- Never paste or print secrets. Supabase keys used by the app are only the public URL and the publishable (anon) key.
- The `C:\` drive root contains an unrelated `.git`. Always run git inside this project folder.
- Free tier only: no paid APIs. OCR runs in the browser (tesseract.js, pdf.js).
- Next.js 16.5 has breaking changes. Read `node_modules/next/dist/docs/` before using an API you are unsure of (e.g. `proxy.ts` replaces `middleware.ts`). Cache Components is on: request data (cookies, pathname, searchParams) must sit behind `<Suspense>`.
- Run `npx next typegen` after adding a route.
- If a step needs the user (a sign-in, a dashboard click), do every other step first, then stop and say exactly what is needed.

## Log
- Project scaffolded, git initialised, progress file created.
- Spec v2 written. Packages installed, shadcn (Radix, preset nova) added.
- Extraction engine written in `src/lib/extract/` with 28 passing unit tests.
- 2026-12-11: all screens built and committed; build passes with partial prerendering. OCR check on made-up images passed; decimal-point repair added. Waiting on GitHub and Supabase sign-ins.
- 2026-12-11: Supabase project created, migration applied, RLS test passed. Deployed to https://reportstore.vercel.app. Owner asked for the existing public repo sps1590/MedRecord and no Docker. Waiting on GitHub sign-in (gh device code) and on turning off Confirm email.

- 2026-12-11: End-to-end test in the built-in browser (owner's account, made-up samples served from git-ignored `public/__test__/`). Passed: photo scan (13/13 after OCR fixes), PDF scan (9/9), save, duplicate warning, Records search/filters/order/by-report, CSV and Excel export, report detail, edit, manual entry, delete, Trends, history drawer. Fixed: route-level loading skeletons (Cache Components errors), greyscale-first OCR + despeckle, off-scale range flag, patient names containing "sample", Scan tab reopening on a saved report, duplicate-dialog wording, edit-page hydration mismatch, typed test names by alias. NEXT: Settings tab, phone/tablet layouts, history drawer's Status column is clipped on narrow drawer, `npm run build`, push (`git push -u origin main`, owner authorises Git Credential Manager), `npx vercel deploy --prod --yes`, live check, delete `public/__test__/`, mark DONE.
- 2026-12-11: Finished the browser test (Settings, phone, tablet, 1024px, history drawer) and fixed the layout issues it found. Retested every tab on the production build: all passed. Renamed the Vercel project to `medrecord` (medrecord.vercel.app belongs to another Vercel user) and deployed to https://medrecord-app.vercel.app; reportstore.vercel.app 308-redirects there.
- 2026-12-11: Pushed to GitHub, connected Vercel to the repo, Status DONE, `reportstore-resume` task disabled.
- 2026-12-11: Renamed the app to MedRecord everywhere users see it (titles, install name, logo text, disclaimers, privacy notice, export file names `medrecord-YYYY-MM-DD`).
