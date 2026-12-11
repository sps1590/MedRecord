-- Report Store: initial schema.
-- Every row and every file belongs to one user; row-level security keeps it private.

-- ── Tables ──────────────────────────────────────────────────

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  patient_name text,
  hospital_name text not null,
  report_date date not null,
  report_time time,
  files jsonb not null default '[]'::jsonb,
  file_hash text,
  extraction_method text not null default 'manual',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_hospital_len check (char_length(hospital_name) between 1 and 200),
  constraint reports_patient_len check (patient_name is null or char_length(patient_name) <= 120),
  constraint reports_notes_len check (notes is null or char_length(notes) <= 2000),
  constraint reports_date_range check (report_date between date '1990-01-01' and date '2100-01-01'),
  constraint reports_files_array check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 10),
  constraint reports_hash_format check (file_hash is null or file_hash ~ '^[0-9a-f]{64}$'),
  constraint reports_method check (extraction_method in ('pdf-text', 'ocr', 'manual'))
);

create table public.test_results (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  test_type text not null default 'Other',
  test_name text not null,
  raw_name text,
  result_value text not null,
  numeric_value numeric,
  unit text,
  reference_value text,
  status text not null default 'Unknown',
  -- Copied from the report so the records view needs no join; kept in sync by triggers.
  report_date date not null,
  report_time time,
  hospital_name text not null,
  patient_name text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  constraint results_type check (test_type in (
    'Hematology', 'Coagulation', 'Diabetes', 'Kidney Function', 'Electrolytes', 'Liver Function',
    'Lipid Profile', 'Thyroid', 'Cardiac', 'Biochemistry', 'Serology', 'Immunology',
    'Vitamins & Minerals', 'Hormones', 'Tumor Markers', 'Pancreatic', 'Urinalysis', 'Stool', 'Other')),
  constraint results_status check (status in ('Normal', 'High', 'Low', 'Abnormal', 'Unknown')),
  constraint results_name_len check (char_length(test_name) between 1 and 120),
  constraint results_raw_len check (raw_name is null or char_length(raw_name) <= 200),
  constraint results_value_len check (char_length(result_value) between 1 and 100),
  constraint results_unit_len check (unit is null or char_length(unit) <= 40),
  constraint results_ref_len check (reference_value is null or char_length(reference_value) <= 300),
  constraint results_position check (position between 0 and 1000)
);

create index idx_reports_user_date on public.reports (user_id, report_date desc, report_time desc);
create index idx_reports_user_hash on public.reports (user_id, file_hash) where file_hash is not null;
create index idx_results_report on public.test_results (report_id);
create index idx_results_sorting on public.test_results (user_id, test_type, test_name, report_date, report_time);

-- ── Row-level security ──────────────────────────────────────

alter table public.reports enable row level security;
alter table public.test_results enable row level security;

revoke all on public.reports, public.test_results from anon;
grant select, insert, update, delete on public.reports, public.test_results to authenticated;

create policy "Own reports: read" on public.reports
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Own reports: add" on public.reports
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own reports: change" on public.reports
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own reports: delete" on public.reports
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Own results: read" on public.test_results
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Own results: add" on public.test_results
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.reports r where r.id = report_id and r.user_id = (select auth.uid()))
  );
create policy "Own results: change" on public.test_results
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.reports r where r.id = report_id and r.user_id = (select auth.uid()))
  );
create policy "Own results: delete" on public.test_results
  for delete to authenticated using (user_id = (select auth.uid()));

-- ── Triggers ────────────────────────────────────────────────

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger reports_touch_updated_at
  before update on public.reports
  for each row execute function public.touch_updated_at();

-- Fills a new result's copied report fields from its report (and refuses reports the user cannot see).
create function public.fill_result_from_report()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  r record;
begin
  select rep.user_id, rep.report_date, rep.report_time, rep.hospital_name, rep.patient_name
    into r
    from public.reports rep
   where rep.id = new.report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  new.user_id := r.user_id;
  new.report_date := r.report_date;
  new.report_time := r.report_time;
  new.hospital_name := r.hospital_name;
  new.patient_name := r.patient_name;
  return new;
end;
$$;

create trigger results_fill_from_report
  before insert or update of report_id on public.test_results
  for each row execute function public.fill_result_from_report();

-- Keeps copied fields in step when a report's header is edited.
create function public.sync_results_from_report()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.test_results tr
     set report_date = new.report_date,
         report_time = new.report_time,
         hospital_name = new.hospital_name,
         patient_name = new.patient_name
   where tr.report_id = new.id;
  return new;
end;
$$;

create trigger reports_sync_results
  after update of report_date, report_time, hospital_name, patient_name on public.reports
  for each row execute function public.sync_results_from_report();

-- Per-user limits that protect the free tier.
create function public.enforce_report_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.reports rep where rep.user_id = new.user_id) >= 1000 then
    raise exception 'You have reached the limit of 1,000 reports.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger reports_limit
  before insert on public.reports
  for each row execute function public.enforce_report_limit();

create function public.enforce_result_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.test_results tr where tr.report_id = new.report_id) >= 150 then
    raise exception 'A report can hold at most 150 results.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger results_limit
  before insert on public.test_results
  for each row execute function public.enforce_result_limit();

-- ── Save and update in one transaction ──────────────────────

-- Inserts the tests array (JSON objects) for a report, in order.
create function public.insert_results(target_report uuid, tests jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if tests is null or jsonb_typeof(tests) <> 'array' then
    raise exception 'tests must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(tests) > 150 then
    raise exception 'A report can hold at most 150 results.' using errcode = 'P0001';
  end if;

  insert into public.test_results
    (report_id, test_type, test_name, raw_name, result_value, numeric_value, unit, reference_value, status, position)
  select target_report,
         coalesce(nullif(btrim(t ->> 'test_type'), ''), 'Other'),
         btrim(t ->> 'test_name'),
         nullif(btrim(t ->> 'raw_name'), ''),
         btrim(t ->> 'result_value'),
         case when jsonb_typeof(t -> 'numeric_value') = 'number' then (t ->> 'numeric_value')::numeric end,
         nullif(btrim(t ->> 'unit'), ''),
         nullif(btrim(t ->> 'reference_value'), ''),
         coalesce(nullif(t ->> 'status', ''), 'Unknown'),
         (ord - 1)::int
    from jsonb_array_elements(tests) with ordinality as x(t, ord);
end;
$$;

create function public.save_report(report jsonb, tests jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;

  insert into public.reports
    (id, patient_name, hospital_name, report_date, report_time, files, file_hash, extraction_method, notes)
  values (
    coalesce(nullif(report ->> 'id', '')::uuid, gen_random_uuid()),
    nullif(btrim(report ->> 'patient_name'), ''),
    btrim(report ->> 'hospital_name'),
    (report ->> 'report_date')::date,
    nullif(report ->> 'report_time', '')::time,
    coalesce(report -> 'files', '[]'::jsonb),
    nullif(report ->> 'file_hash', ''),
    coalesce(nullif(report ->> 'extraction_method', ''), 'manual'),
    nullif(btrim(report ->> 'notes'), '')
  )
  returning id into new_id;

  perform public.insert_results(new_id, tests);
  return new_id;
end;
$$;

create function public.update_report(report_id uuid, report jsonb, tests jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.reports rep
     set patient_name = nullif(btrim(report ->> 'patient_name'), ''),
         hospital_name = btrim(report ->> 'hospital_name'),
         report_date = (report ->> 'report_date')::date,
         report_time = nullif(report ->> 'report_time', '')::time,
         notes = nullif(btrim(report ->> 'notes'), ''),
         files = case when report ? 'files' then report -> 'files' else rep.files end
   where rep.id = update_report.report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;

  delete from public.test_results tr where tr.report_id = update_report.report_id;
  perform public.insert_results(update_report.report_id, tests);
end;
$$;

-- Deletes the caller's data and account. The app removes their files through the Storage API first.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  delete from public.reports where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.insert_results(uuid, jsonb) from public, anon;
revoke execute on function public.save_report(jsonb, jsonb) from public, anon;
revoke execute on function public.update_report(uuid, jsonb, jsonb) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.insert_results(uuid, jsonb) to authenticated;
grant execute on function public.save_report(jsonb, jsonb) to authenticated;
grant execute on function public.update_report(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- Trigger functions are never called directly.
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.fill_result_from_report() from public, anon, authenticated;
revoke execute on function public.sync_results_from_report() from public, anon, authenticated;
revoke execute on function public.enforce_report_limit() from public, anon, authenticated;
revoke execute on function public.enforce_result_limit() from public, anon, authenticated;

-- ── Storage: private bucket, one folder per user ─────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-scans', 'report-scans', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "Own scans: read" on storage.objects
  for select to authenticated
  using (bucket_id = 'report-scans' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Own scans: add" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'report-scans' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Own scans: change" on storage.objects
  for update to authenticated
  using (bucket_id = 'report-scans' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'report-scans' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Own scans: delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'report-scans' and (storage.foldername(name))[1] = (select auth.uid()::text));
