import type { Metadata } from "next";
import { getAllResults } from "@/lib/data/queries";
import { TrendsView } from "./trends-view";

export const metadata: Metadata = { title: "Trends" };

export default async function TrendsPage({ searchParams }: PageProps<"/trends">) {
  const [{ test }, results] = await Promise.all([searchParams, getAllResults()]);
  return <TrendsView results={results} initialTest={typeof test === "string" ? test : null} />;
}
