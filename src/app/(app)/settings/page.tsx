import { HeartPulse, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/data/queries";
import { AccountCard, DangerZone, ExportAllCard, InstallCard } from "./settings-client";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ count: reports }, { count: results }] = await Promise.all([
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("test_results").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" description="Your account, appearance and data." />
      <div className="space-y-5">
        <AccountCard email={user.email} />

        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Light, dark, or match your device.</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeToggle />
          </CardContent>
        </Card>

        <ExportAllCard reports={reports ?? 0} results={results ?? 0} />
        <InstallCard />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" /> Privacy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Reports are read on your device. Only the results you save and a compressed copy of each scan are stored in
              your account, and nobody else who uses Report Store can see them.
            </p>
            <Link href="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">
              Read the full privacy notice
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HeartPulse className="size-4 text-high" /> Medical disclaimer
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Report Store is a record keeper, not a medical device. Automatic reading can make mistakes, and High/Low labels
            only compare a value with the range printed on the report. Always check results against the original report and
            talk to a qualified doctor about what they mean.
          </CardContent>
        </Card>

        <DangerZone />
      </div>
    </div>
  );
}
