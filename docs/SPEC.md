# Project Specification: MedRecord â€” Pathology Report Scanner & Longitudinal Tracker

> Version 2 (completed). Supersedes the original draft kept in `docs/SPEC-original.md`.
> Every change from the draft is listed in section 12 with its reason.

## 1. Overview

- **Name:** MedRecord (called Report Store until 2026-12-11)
- **Folder:** `Downloads\projects\reportstore` on the build PC
- **Goal:** A web app where anyone can sign up, scan or upload pathology lab reports (photos or PDFs), have the results read automatically, check and correct them, and keep them as one growing history that can be grouped, sorted, charted and exported.
- **Cost:** free to run. Only free tiers are used (Vercel Hobby, Supabase Free, GitHub). No paid AI API.
- **Devices:** phone, tablet and PC, in light and dark themes, installable as an app (PWA).
- **Not a medical device:** the app records and displays results. It gives no diagnosis or advice, and says so on screen.

## 2. Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.5 (App Router, Turbopack, React 19), TypeScript strict |
| Styling / UI | Tailwind CSS 4, shadcn/ui (Radix), lucide-react icons, next-themes, sonner toasts, vaul drawers |
| Auth, database, files | Supabase: Auth (email + password), PostgreSQL with row-level security, private Storage bucket |
| Supabase client | `@supabase/supabase-js` + `@supabase/ssr` (cookie sessions; `src/proxy.ts` refreshes them) |
| Reading reports | In the browser, free: `pdfjs-dist` (text layer of digital PDFs, and page rendering for scanned PDFs) and `tesseract.js` (OCR for photos and scanned pages), followed by our own parser |
| Charts | recharts (through the shadcn chart wrapper) |
| Export | `papaparse` (CSV), `write-excel-file` (XLSX) |
| Tests | Vitest for the extraction engine and data helpers |
| Hosting | Vercel Hobby, functions in `bom1` (Mumbai), Supabase in `ap-south-1` (Mumbai) |
| Source | Private GitHub repository, auto-deploy from `main` |

## 3. Users and access

- Open sign-up with email + password. Email confirmation is **off** (Supabase's free email service only delivers to the project team), so there is no password-reset email: the sign-up page says this, and signed-in users can change their password in Settings.
- Every row and every file belongs to one user. Row-level security on every table and on the storage bucket makes a user's data invisible to everyone else. The database owner (project admin) can still see all data; the privacy notice says so.
- Each report can carry an optional **patient name**, so one account can track family members without mixing their trends. Filters and trends can be narrowed to one patient.
- Abuse limits per user (enforced in the database): at most 1,000 reports and 150 test rows per report. Files: images are compressed in the browser before upload; the bucket accepts JPEG, PNG, WebP and PDF up to 10 MB each.

## 4. Functional requirements

### A. Scanning and upload (Scan tab)
- Drag-and-drop or choose files: `.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`. Several images can be added as pages of one report.
- "Take photo" button uses the camera (`accept="image/*" capture="environment"`).
- "Enter manually" starts an empty review form.
- Before saving, images are re-encoded (max 2,000 px long side, WebP/JPEG ~80%) to save storage; PDFs are stored as is.
- A SHA-256 hash of the files warns when the same report was already saved ("Save anyway" is allowed).

### B. Automatic extraction (free, on the device)
Pipeline in `src/lib/extract/`:
1. **PDF with a text layer:** read text items with positions from pdf.js and rebuild table rows from their x/y coordinates (accurate, no OCR).
2. **Photos and scanned PDFs:** render/load the page, fix EXIF orientation, convert to grayscale, scale to a good OCR size, stretch contrast, apply adaptive (Bradley) thresholding, then OCR with Tesseract (English) in page-segmentation mode 6. Rows are rebuilt from word bounding boxes. If fewer than 3 tests are found, retry in sparse-text mode (11) and keep the better result.
3. **Parser** (pure TypeScript, unit-tested) turns lines into the strict JSON below:
   - `hospital_name` â€” top-of-page line containing words like Hospital, Clinic, Diagnostic, Laboratory, Medical, Centre/Center, Pathology.
   - `report_date` (YYYY-MM-DD) â€” preference: report/reported date, then collection date, then received/registration date, then any date. Day-first is assumed when ambiguous (Bangladesh). Formats: `dd/mm/yyyy`, `dd-mm-yy`, `dd.mm.yyyy`, `yyyy-mm-dd`, `12 Jan 2026`, `12-Jan-26`, `Jan 12, 2026`.
   - `report_time` (HH:MM, 24 h, nullable) â€” a time on the chosen date line or a labelled time, AM/PM converted.
   - `patient_name` (nullable) and patient sex (used only to choose sex-specific reference ranges).
   - `tests[]`, each with `test_type`, `test_name` (standardised), `raw_name` (as printed), `result_value` (text as printed), `numeric_value` (number or null), `unit` (normalised, e.g. `gm/dl` â†’ `g/dL`), `reference_value` (text), `status` (`Normal | High | Low | Abnormal | Unknown`) and a confidence level.
   - **Name standardisation:** a dictionary of about 150 common tests with their aliases (e.g. `HGB`, `Hb`, `Haemoglobin` â†’ `Hemoglobin`; `SGPT`, `ALT` â†’ `ALT (SGPT)`; `FBS`, `Glucose (Fasting)` â†’ `Fasting Blood Sugar`) and each test's category. Section headings in the report (e.g. "URINE R/E") set the category for tests not in the dictionary and switch ambiguous names (Albumin, Sugar, Proteinâ€¦) to their urine versions.
   - **Status:** computed by comparing the numeric result with the reference range (`a - b`, `< x`, `up to x`, `> x`, sex-specific ranges); for text results, a positive/present/reactive result against a negative/nil reference is `Abnormal`; a printed `H`/`L` flag is used when no range can be read; otherwise `Unknown`.
   - **Non-numeric results** (`Positive`, `Nil`, `Trace`, `++`, `2-4 /HPF`, `<0.5`, blood groups) are kept as text, with `numeric_value` set where meaningful (e.g. `<0.5` â†’ 0.5, `2-4` â†’ 4).
- Categories (fixed list, editable per row): Hematology, Coagulation, Diabetes, Kidney Function, Electrolytes, Liver Function, Lipid Profile, Thyroid, Cardiac, Biochemistry, Serology, Immunology, Vitamins & Minerals, Hormones, Tumor Markers, Pancreatic, Urinalysis, Stool, Other.
- Blurry or unreadable scans never block the user: the review form opens with whatever was found (or empty), low-confidence rows are highlighted, and a tip suggests retaking the photo flat and well lit.

### C. Review before saving (human in the loop)
- Split screen on tablet/PC (document left, form right); stacked on phones with a collapsible preview.
- Editable header (hospital, date, time, patient) and an editable test table: name (with suggestions from the dictionary and the user's history), category, result, unit, reference, status (recomputed on edit, can be overridden), delete row, add row.
- **Save & Append to Records** writes the report and all rows in one transaction (database function `save_report`). Nothing is ever overwritten; each report adds rows.

### D. Records, sorting and grouping (Records tab)
- Two views as tabs: **By test** (grouped Test Type â†’ Test Name â†’ date) and **By report** (one card per report).
- Sort: Test Type Aâ€“Z, then Test Name Aâ€“Z, then Date + Time with an **Oldest first / Newest first** toggle.
- Filters: search (test name), test type, hospital, patient, date range, "flagged only".
- Abnormal results show subtle badges (High â†‘ red, Low â†“ blue, Abnormal orange).
- Each report has a detail page with its scan(s), its results, Edit (same editor, saved atomically with `update_report`) and Delete (also removes its files).

### E. Trends (Trends tab + history drawer)
- Clicking a test name anywhere opens a history drawer: chronological table (date, time, result, unit, reference, status, hospital) and a line chart.
- The Trends tab lists every tracked test with its latest value and a sparkline; choosing one shows the full chart and table.
- Charts draw one line per unit, so results in different units (mg/dL vs mmol/L) are never mixed; the reference range is shaded when it is the same for all points.

### F. Export
- **Export** button on Records: CSV (UTF-8 with BOM, opens correctly in Excel) and Excel `.xlsx`.
- Columns, sorted as in the Records view: `Test Type | Test Name | Date | Time | Result | Unit | Reference Value | Hospital/Center Name | Status | Patient`.
- Exports the current filtered view; with no filters this is the full master file.

### G. Home and Settings tabs
- Home: greeting, counts (reports, tests tracked), latest flagged results, recent reports, quick Scan button.
- Settings: account (email, change password, sign out), appearance (light/dark/system), data (export all, delete all my data, delete account), privacy notice, medical disclaimer, how to install the app.

## 5. Navigation and layout

- Tabs: **Home, Scan, Records, Trends, Settings**.
- Phone (< 768 px): bottom tab bar (Scan emphasised), top bar with page title; safe-area padding.
- Tablet (768â€“1279 px): left navigation rail with icons and short labels.
- PC (â‰¥ 1280 px): left sidebar with full labels; content up to ~1,400 px wide.
- Public pages: `/login`, `/signup`. Everything else needs a session (`src/proxy.ts` redirects; every server query also checks the user).

## 6. Database (Supabase PostgreSQL)

Migration file: `supabase/migrations/0001_init.sql` (applied through the Supabase connector). Summary:

```sql
-- reports: one row per uploaded document
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  patient_name text,
  hospital_name text not null,
  report_date date not null,
  report_time time,
  files jsonb not null default '[]',          -- [{path, name, type, size}] in bucket report-scans
  file_hash text,                              -- duplicate warning
  extraction_method text not null default 'manual' check (extraction_method in ('pdf-text','ocr','manual')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- test_results: one row per test line (report fields copied for sorting and export)
create table public.test_results (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  test_type text not null default 'Other',
  test_name text not null,
  raw_name text,
  result_value text not null,
  numeric_value numeric,
  unit text,
  reference_value text,
  status text not null default 'Unknown' check (status in ('Normal','High','Low','Abnormal','Unknown')),
  report_date date not null,
  report_time time,
  hospital_name text not null,
  patient_name text,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index idx_results_sorting on public.test_results (user_id, test_type, test_name, report_date, report_time);
```

Also in the migration:
- Row-level security on both tables: a user can select/insert/update/delete only rows where `user_id = auth.uid()`; a result can only point at the user's own report.
- Trigger keeping `test_results` report fields in sync when a report's header changes, and `updated_at` triggers.
- Limit triggers (1,000 reports per user, 150 results per report) and length checks on text columns.
- `save_report(report jsonb, tests jsonb)` and `update_report(report_id uuid, report jsonb, tests jsonb)`: `security invoker`, `search_path = ''`, one transaction each.
- `delete_my_account()` for the Settings page (files are removed through the Storage API first).
- Private bucket `report-scans` (10 MB, JPEG/PNG/WebP/PDF) with policies limiting each user to the folder named after their user id.

## 7. Environment variables

| Name | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + `.env.local` | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel + `.env.local` | Public publishable (anon) key; RLS protects the data |

No service-role key and no AI key are needed. `.env.example` lists both names.

## 8. Project structure

```
src/
  app/
    (auth)/login, (auth)/signup        public pages
    (app)/layout.tsx                   shell with tabs
    (app)/page.tsx                     Home
    (app)/scan/                        Scan + review
    (app)/records/, records/[id]/      Records, report detail
    (app)/trends/                      Trends
    (app)/settings/                    Settings
    manifest.ts, icon, apple-icon      PWA
  components/                          ui/ (shadcn), app-shell, report-editor, test-history, chartsâ€¦
  lib/
    extract/                           dictionary, parse-*, pdf, ocr, preprocess (+ tests)
    supabase/                          client, server, proxy helpers
    data/                              queries, sorting, grouping, export
  proxy.ts
supabase/migrations/0001_init.sql
docs/SPEC.md, PROGRESS.md, README.md
```

## 9. Quality rules

- TypeScript strict, no `any` in app code; small focused modules.
- Every server query checks the signed-in user; RLS is the final guard.
- Errors are handled with friendly messages: unreadable scans, missing date/time, non-numeric results, upload failures, offline.
- Accessibility: keyboard reachable, visible focus, labels on inputs, colour never the only signal (status badges also show arrows/text).
- Before shipping: lint, type check, unit tests and production build must pass.

## 10. Deployment

1. Private GitHub repository `reportstore`, branch `main`.
2. Supabase project `reportstore` (Free, `ap-south-1`), migration applied, email confirmation off, security advisor clean.
3. Vercel project linked to the GitHub repository (auto-deploy on push), region `bom1`, both environment variables set for Production, Preview and Development.

## 11. Known limits (free tier)

- Free OCR is less accurate than a paid AI model: tilted, blurry or handwritten reports need more correction. Digital PDFs are read almost perfectly.
- Supabase pauses a free project after about a week without activity; it is restored from the Supabase dashboard.
- Supabase Free: 500 MB database, 1 GB file storage. Vercel Hobby is for non-commercial use.
- No password-reset email (see section 3).

## 12. Changes from the original draft

| Draft | Now | Reason |
|---|---|---|
| Claude 3.5 / 3.7 Sonnet vision for extraction | Free in-browser OCR + parser | Those models are retired, the Claude API is paid, and Gemini's free tier forbids personal or sensitive data. The owner asked for a free app |
| `/api/extract` route receiving base64 | Removed; extraction runs on the user's device | Free, private, and avoids Vercel's 4.5 MB request limit |
| No login; `user_id` columns unused | Email + password sign-up, RLS on all tables and files | Medical data must not be public; the owner chose open sign-up |
| `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` | Not used | Nothing needs them; fewer secrets to leak |
| `xlsx` (SheetJS from npm) | `write-excel-file` | The npm `xlsx` package is outdated and has open security advisories |
| `file_url text` | `files jsonb` with storage paths | Bucket is private (signed URLs on demand); a report can have several pages |
| Status from AI only | Computed from the reference range, overridable | Works without AI and stays consistent |
| Added | `patient_name`, `numeric_value`, `raw_name`, duplicate hash, limits | Family use, charts, traceability, protecting the free tier |
| `src/app/page.tsx` dashboard + modals | Five tabs (Home, Scan, Records, Trends, Settings) | Owner asked for tabs that work on phone and PC |
| `~/Downloads/Project/Repot store` | `~/Downloads/projects/reportstore` | npm package names cannot contain spaces or capitals |
| Ask for confirmation after each phase | Build runs straight through; `PROGRESS.md` + an hourly scheduled task resume it after a usage limit | Owner's instruction |
