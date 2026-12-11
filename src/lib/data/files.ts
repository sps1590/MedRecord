/** Browser helpers for report files: compression, duplicate hashes, storage upload and removal. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isPdf } from "@/lib/extract";
import { canvasToBlob, drawScaled, loadBitmap, releaseCanvas } from "@/lib/extract/preprocess";
import { SCANS_BUCKET } from "@/lib/supabase/env";
import type { Database } from "@/lib/supabase/database.types";
import type { ReportFile } from "./types";

const STORE_LONG_SIDE = 2000;

/** Images are re-encoded (max 2,000 px, JPEG ~80%) to save storage; PDFs are kept as they are. */
export async function compressForUpload(file: File): Promise<{ blob: Blob; type: string; ext: string }> {
  if (isPdf(file)) return { blob: file, type: "application/pdf", ext: "pdf" };
  const bitmap = await loadBitmap(file);
  const canvas = drawScaled(bitmap, STORE_LONG_SIDE);
  bitmap.close();
  try {
    const blob = await canvasToBlob(canvas, "image/jpeg", 0.8);
    // Keep the original if re-encoding made it bigger (already small and compressed).
    if (blob.size >= file.size && file.type === "image/jpeg") return { blob: file, type: "image/jpeg", ext: "jpg" };
    return { blob, type: "image/jpeg", ext: "jpg" };
  } finally {
    releaseCanvas(canvas);
  }
}

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** One SHA-256 for the whole set of files (order matters), used to warn about duplicates. */
export async function hashFiles(files: File[]): Promise<string | null> {
  if (!files.length || !globalThis.crypto?.subtle) return null;
  const parts: string[] = [];
  for (const f of files) parts.push(hex(await crypto.subtle.digest("SHA-256", await f.arrayBuffer())));
  if (parts.length === 1) return parts[0];
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join(":"))));
}

function safeName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "");
  return (base || "page").slice(0, 40).toLowerCase();
}

/** Uploads files to `{userId}/{reportId}/…` in the private bucket. Removes partial uploads on failure. */
export async function uploadReportFiles(
  supabase: SupabaseClient<Database>,
  userId: string,
  reportId: string,
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<ReportFile[]> {
  const uploaded: ReportFile[] = [];
  try {
    for (const [i, file] of files.entries()) {
      onProgress?.(i, files.length);
      const { blob, type, ext } = await compressForUpload(file);
      const path = `${userId}/${reportId}/${String(i + 1).padStart(2, "0")}-${safeName(file.name)}.${ext}`;
      const { error } = await supabase.storage.from(SCANS_BUCKET).upload(path, blob, { contentType: type, upsert: false });
      if (error) throw new Error(`Uploading "${file.name}" failed: ${error.message}`);
      uploaded.push({ path, name: file.name, type, size: blob.size });
    }
    onProgress?.(files.length, files.length);
    return uploaded;
  } catch (err) {
    await removeFiles(supabase, uploaded.map((f) => f.path));
    throw err;
  }
}

export async function removeFiles(supabase: SupabaseClient<Database>, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100);
    if (batch.length) await supabase.storage.from(SCANS_BUCKET).remove(batch);
  }
}

/** Short-lived private links for showing scans. */
export async function signedUrls(supabase: SupabaseClient<Database>, paths: string[], seconds = 3600): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!paths.length) return map;
  const { data } = await supabase.storage.from(SCANS_BUCKET).createSignedUrls(paths, seconds);
  for (const item of data ?? []) if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
  return map;
}
