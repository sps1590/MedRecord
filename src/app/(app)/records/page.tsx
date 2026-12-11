import type { Metadata } from "next";
import { getAllReports, getAllResults } from "@/lib/data/queries";
import { RecordsView } from "./records-view";

export const metadata: Metadata = { title: "Records" };

export default async function RecordsPage({ searchParams }: PageProps<"/records">) {
  const [{ view, flagged, q }, results, reports] = await Promise.all([searchParams, getAllResults(), getAllReports()]);
  return (
    <RecordsView
      results={results}
      reports={reports}
      initialView={view === "reports" ? "reports" : "tests"}
      initialFlagged={flagged === "1"}
      initialQuery={typeof q === "string" ? q : ""}
    />
  );
}
