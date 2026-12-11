/** Writes from the browser. Every call runs as the signed-in user; row-level security is the final guard. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExtractionMethod } from "@/lib/extract/types";
import type { Database } from "@/lib/supabase/database.types";
import { draftPayload, type ReportDraft } from "./draft";
import { removeFiles, uploadReportFiles } from "./files";
import type { ReportFile } from "./types";

type Client = SupabaseClient<Database>;

/** Turns database and network errors into sentences a person can act on. */
export function friendlyError(err: unknown): string {
  const message = err instanceof Error ? err.message : typeof err === "object" && err && "message" in err ? String(err.message) : String(err);
  if (/failed to fetch|network|load failed|fetch failed/i.test(message)) {
    return "You seem to be offline. Check the connection and try again.";
  }
  if (/jwt|not signed in|sign in first|401/i.test(message)) return "Your session has ended. Sign in again.";
  if (/at most 150 results|1,000 reports/i.test(message)) return message;
  if (/payload too large|exceeded the maximum allowed size|413/i.test(message)) return "A file is too large (10 MB limit).";
  if (/mime type|invalid_mime/i.test(message)) return "That file type can't be stored. Use JPEG, PNG, WebP or PDF.";
  return message || "Something went wrong. Please try again.";
}

async function currentUserId(supabase: Client): Promise<string> {
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) throw new Error("Sign in first.");
  return id;
}

export interface Duplicate {
  id: string;
  report_date: string;
  hospital_name: string;
}

export async function findDuplicate(supabase: Client, hash: string | null): Promise<Duplicate | null> {
  if (!hash) return null;
  const { data } = await supabase
    .from("reports")
    .select("id, report_date, hospital_name")
    .eq("file_hash", hash)
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

export interface SaveOptions {
  draft: ReportDraft;
  files: File[];
  hash: string | null;
  method: ExtractionMethod;
  onStage?: (message: string) => void;
}

/** Uploads the scans, then saves the report and all results in one database transaction. */
export async function saveNewReport(supabase: Client, opts: SaveOptions): Promise<string> {
  const userId = await currentUserId(supabase);
  const reportId = crypto.randomUUID();
  let uploaded: ReportFile[] = [];
  if (opts.files.length) {
    uploaded = await uploadReportFiles(supabase, userId, reportId, opts.files, (done, total) =>
      opts.onStage?.(done < total ? `Uploading scan ${done + 1} of ${total}…` : "Saving results…"),
    );
  }
  opts.onStage?.("Saving results…");
  const { report, tests } = draftPayload(opts.draft);
  const { data, error } = await supabase.rpc("save_report", {
    report: {
      ...report,
      id: reportId,
      files: uploaded.map((f) => ({ ...f })),
      file_hash: opts.hash,
      extraction_method: opts.method,
    },
    tests,
  });
  if (error) {
    await removeFiles(supabase, uploaded.map((f) => f.path));
    throw new Error(friendlyError(error));
  }
  return data ?? reportId;
}

export async function updateExistingReport(supabase: Client, reportId: string, draft: ReportDraft): Promise<void> {
  const { report, tests } = draftPayload(draft);
  const { error } = await supabase.rpc("update_report", { report_id: reportId, report, tests });
  if (error) throw new Error(friendlyError(error));
}

/** Deletes a report, its results (cascade) and its scans. */
export async function deleteReport(supabase: Client, report: { id: string; files: ReportFile[] }): Promise<void> {
  const { error } = await supabase.from("reports").delete().eq("id", report.id);
  if (error) throw new Error(friendlyError(error));
  await removeFiles(supabase, report.files.map((f) => f.path)).catch(() => undefined);
}

async function allFilePaths(supabase: Client): Promise<string[]> {
  const paths: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("reports").select("files").range(from, from + 999);
    if (error) throw new Error(friendlyError(error));
    for (const row of data ?? []) {
      if (Array.isArray(row.files)) {
        for (const f of row.files) {
          if (f && typeof f === "object" && !Array.isArray(f) && typeof f.path === "string") paths.push(f.path);
        }
      }
    }
    if (!data || data.length < 1000) break;
  }
  return paths;
}

/** Removes every report, result and scan of the signed-in user. The account stays. */
export async function deleteAllData(supabase: Client): Promise<void> {
  const userId = await currentUserId(supabase);
  const paths = await allFilePaths(supabase);
  await removeFiles(supabase, paths);
  const { error } = await supabase.from("reports").delete().eq("user_id", userId);
  if (error) throw new Error(friendlyError(error));
}

/** Removes all data, then the account itself, then signs out. */
export async function deleteAccount(supabase: Client): Promise<void> {
  await deleteAllData(supabase);
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw new Error(friendlyError(error));
  await supabase.auth.signOut();
}
