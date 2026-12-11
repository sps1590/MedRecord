import type { Metadata } from "next";
import { getSuggestions } from "@/lib/data/queries";
import { ScanFlow } from "./scan-flow";

export const metadata: Metadata = { title: "Scan" };

export default async function ScanPage({ searchParams }: PageProps<"/scan">) {
  const [{ mode }, suggestions] = await Promise.all([searchParams, getSuggestions()]);
  return <ScanFlow suggestions={suggestions} startMode={mode === "manual" ? "manual" : mode === "upload" ? "upload" : null} />;
}
