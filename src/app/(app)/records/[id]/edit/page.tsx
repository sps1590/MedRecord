import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getReport, getSignedFileUrls, getSuggestions } from "@/lib/data/queries";
import { EditReport } from "./edit-report";

export const metadata: Metadata = { title: "Edit report" };

export default async function EditReportPage({ params }: PageProps<"/records/[id]/edit">) {
  const { id } = await params;
  const [found, suggestions] = await Promise.all([getReport(id), getSuggestions()]);
  if (!found) notFound();
  const urls = await getSignedFileUrls(found.report.files.map((f) => f.path));
  const pages = found.report.files.flatMap((f) =>
    urls[f.path] ? [{ url: urls[f.path], kind: f.type.startsWith("image/") ? ("image" as const) : ("pdf" as const), name: f.name }] : [],
  );
  return <EditReport report={found.report} results={found.results} pages={pages} suggestions={suggestions} />;
}
