import "server-only";
import { redirect } from "next/navigation";
import { SCANS_BUCKET } from "@/lib/supabase/env";
import { createClient, getCurrentUser, type CurrentUser } from "@/lib/supabase/server";
import { distinct } from "./sort";
import { toReportRow, toResultRow, type ReportRow, type ResultRow } from "./types";

const PAGE = 1000;

/** The signed-in user, or a redirect to the sign-in page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Every result of the user (paged past the 1,000-row API limit). */
export async function getAllResults(): Promise<ResultRow[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const rows: ResultRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("test_results")
      .select("*")
      .eq("user_id", user.id)
      .order("report_date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []).map(toResultRow));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

export async function getAllReports(): Promise<ReportRow[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const rows: ReportRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("reports")
      .select("*")
      .eq("user_id", user.id)
      .order("report_date", { ascending: false })
      .order("report_time", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []).map(toReportRow));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

/** Previous names for the editor's autocomplete lists. */
export async function getSuggestions(): Promise<{ testNames: string[]; hospitals: string[]; patients: string[] }> {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: names }, { data: reports }] = await Promise.all([
    supabase.from("test_results").select("test_name").eq("user_id", user.id).limit(5000),
    supabase.from("reports").select("hospital_name, patient_name").eq("user_id", user.id).limit(1000),
  ]);
  return {
    testNames: distinct((names ?? []).map((n) => n.test_name)),
    hospitals: distinct((reports ?? []).map((r) => r.hospital_name)),
    patients: distinct((reports ?? []).map((r) => r.patient_name)),
  };
}

/** Private, short-lived links to a report's scans. */
export async function getSignedFileUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.storage.from(SCANS_BUCKET).createSignedUrls(paths, 60 * 60);
  const out: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  return out;
}

export async function getReport(id: string): Promise<{ report: ReportRow; results: ResultRow[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: report, error }, { data: results, error: resultsError }] = await Promise.all([
    supabase.from("reports").select("*").eq("id", id).eq("user_id", user.id).maybeSingle(),
    supabase.from("test_results").select("*").eq("report_id", id).eq("user_id", user.id).order("position"),
  ]);
  if (error) throw new Error(error.message);
  if (resultsError) throw new Error(resultsError.message);
  if (!report) return null;
  return { report: toReportRow(report), results: (results ?? []).map(toResultRow) };
}
