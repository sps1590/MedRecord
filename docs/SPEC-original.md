# Project Specification: Pathological Report Scanner & Longitudinal Tracker

## 1. Project Overview & Local Environment
- **Project Name:** Repot store
- **Local Directory Path:** `~/Downloads/Project/Repot store` (Windows: `C:\Users\<YourUsername>\Downloads\Project\Repot store` | Mac/Linux: `/Users/<YourUsername>/Downloads/Project/Repot store`)
- **Objective:** Build a full-stack web application that allows a user to scan or upload pathological lab reports (images/PDFs). The system will automatically extract key medical data using AI/OCR, store it in a database, append new results alongside historical records, allow exporting to structured files (CSV/Excel), and sort/group records chronologically by **Test Type**, **Test Name**, and **Date**.

---

## 2. Tech Stack & Infrastructure
- **Frontend & Backend Framework:** Next.js 14+ (App Router) with TypeScript and Tailwind CSS
- **AI / OCR Extraction Engine:** Anthropic Claude API (`claude-3-5-sonnet-latest` or `claude-3-7-sonnet-latest` Vision) or Tesseract.js + LLM structured JSON parsing
- **Database & File Storage:** Supabase (PostgreSQL for structured data + Supabase Storage for raw report scans)
- **Version Control:** Git & GitHub
- **Hosting & Deployment:** Vercel

---

## 3. Core Functional Requirements

### A. Document Scanning & Upload
- Support drag-and-drop file uploads (`.jpg`, `.png`, `.webp`, `.pdf`) and direct mobile/webcam capture (`<input type="file" accept="image/*" capture="environment">`).
- Upload raw scans to a private Supabase Storage bucket (`report-scans`).

### B. Automated Data Extraction (OCR + Structured Output)
When a report is uploaded, extract the following fields into a strict JSON schema:
1. **Hospital / Pathological Test Center Name** (string)
2. **Report Date** (YYYY-MM-DD format)
3. **Report Time** (HH:MM format, nullable if not present on the report)
4. **Test Type / Category** (e.g., *Hematology, Biochemistry, Lipid Profile, Liver Function, Thyroid, Urinalysis, Serology*)
5. **Test Items Array** (a single report often contains multiple tests):
   - **Test Name** (standardized name, e.g., *Hemoglobin*, *HbA1c*, *Serum Creatinine*)
   - **Result Value** (numeric or text result, e.g., `13.5`, `Negative`)
   - **Unit** (e.g., `g/dL`, `mg/dL`, `%`)
   - **Reference Value / Range** (e.g., `13.0 - 17.0 g/dL`)
   - **Flag / Status** (Normal, High, Low — inferred by comparing Result against Reference Value)

### C. Human-in-the-Loop Verification
- Before final saving, display the extracted data in an editable table next to the scanned image preview so the user can fix any OCR typos before committing to the database.

### D. Longitudinal Aggregation & Sorting Engine
- **Append One After Another:** Every newly scanned report must append its test rows to the master dataset without overwriting previous entries.
- **Primary Sorting & Grouping Logic:**
  1. Group/Sort by **Test Type** (Alphabetical)
  2. Sub-group/Sort by **Test Name** (Alphabetical)
  3. Order chronologically by **Date** (Oldest-to-Newest or Newest-to-Oldest toggle) so the user can see their health trends over time side-by-side or row-by-row.
- **Trend View:** Clicking on any specific *Test Name* (e.g., "Fasting Blood Sugar") should display a historical table and line chart comparing all past results from different hospitals and dates.

### E. File Export
- Provide a one-click **"Export Master File"** button that downloads the compiled, sorted longitudinal records as `.csv` and `.xlsx` (Excel) files containing all required columns:
  `Test Type | Test Name | Date | Time | Result | Unit | Reference Value | Hospital/Center Name`

---

## 4. Database Schema (Supabase PostgreSQL)

Claude should generate and run the following SQL migration in Supabase:

```sql
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Reports Metadata Table (Each uploaded document)
create table public.reports (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  hospital_name text not null,
  report_date date not null,
  report_time time,
  file_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Test Results Table (Individual test rows extracted from reports)
create table public.test_results (
  id uuid default uuid_generate_v4() primary key,
  report_id uuid references public.reports(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade,
  test_type text not null default 'General',
  test_name text not null,
  result_value text not null,
  unit text,
  reference_value text,
  status text check (status in ('Normal', 'High', 'Low', 'Abnormal', 'Unknown')) default 'Unknown',
  report_date date not null,
  report_time time,
  hospital_name text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Indexes for fast multi-level sorting (Test Type -> Test Name -> Date)
create index idx_results_sorting on public.test_results (test_type asc, test_name asc, report_date asc, report_time asc);
```

---

## 5. Step-by-Step Development Instructions for Claude

Please execute the following phases sequentially in the local directory `~/Downloads/Project/Repot store`:

### Phase 1: Project Initialization & Git Setup
1. Navigate to `~/Downloads/Project/Repot store` (create the directory if it does not exist).
2. Initialize a Next.js TypeScript project with Tailwind CSS:
   ```bash
   npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
   ```
3. Install required dependencies:
   ```bash
   npm install @supabase/supabase-js @supabase/ssr @anthropic-ai/sdk lucide-react xlsx papaparse
   npm install -D @types/papaparse
   ```
4. Initialize Git and create a clean `.gitignore` (ensuring `.env.local` is ignored):
   ```bash
   git init
   git branch -M main
   ```

### Phase 2: Environment Configuration
Create a `.env.local` template file (`.env.example`) with the following variables:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
ANTHROPIC_API_KEY=your_anthropic_api_key
```

### Phase 3: Backend API & AI Extraction Route (`/api/extract`)
1. Build a Next.js Route Handler at `src/app/api/extract/route.ts`.
2. Accept uploaded image/PDF base64 data.
3. Send the document to Claude Vision API with a strict system prompt instructing it to extract `hospital_name`, `report_date`, `report_time`, and an array of tests (`test_type`, `test_name`, `result_value`, `unit`, `reference_value`, `status`).
4. Normalize common test names (e.g., mapping `"HGB"` or `"Hb"` to `"Hemoglobin"`) so historical tracking groups identical tests accurately across different hospitals.

### Phase 4: Frontend UI Components
1. **Dashboard / Master Table (`src/app/page.tsx`):**
   - Filter bar (Search by test name, filter by Test Type, filter by Hospital, Date range).
   - Multi-level sorted table grouped/ordered by `Test Type` -> `Test Name` -> `Date` & `Time`.
   - Highlight abnormal results (`High` / `Low`) with subtle badges.
   - Export buttons (`Download CSV`, `Download Excel`).
2. **Scanner & Verification Modal (`src/components/ReportScanner.tsx`):**
   - File dropzone + camera capture button.
   - Loading state while AI extracts fields.
   - Split-screen review UI (Scanned document on the left, editable form & test rows on the right) with a **"Save & Append to Records"** button.
3. **Test History Drawer (`src/components/TestHistoryModal.tsx`):**
   - Clicking any test row opens a chronological timeline comparing all past values for that specific test across dates and hospitals.

### Phase 5: Git Push, Supabase Connection & Vercel Deployment
1. Provide exact commands to stage, commit, and push all files to GitHub:
   ```bash
   git add .
   git commit -m "Initial commit: Pathological Report Scanner & Tracker"
   git remote add origin <YOUR_GITHUB_REPO_URL>
   git push -u origin main
   ```
2. Provide instructions for linking the GitHub repository to **Vercel**, configuring the environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ANTHROPIC_API_KEY`), and deploying to production.

---

## 6. Continuous Development Rules for Claude
- **Code Quality:** Always write modular, strongly-typed TypeScript code.
- **Error Handling:** Gracefully handle blurry scans, missing timestamps, or non-numeric results (e.g., `"Positive"`, `"Trace"`).
- **Iterative Workflow:** After completing each phase, summarize what was built, list the files created/modified, and ask for confirmation or `.env` keys before moving to the next phase.