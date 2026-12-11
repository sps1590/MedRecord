"use client";

import { Download, FileSpreadsheet, FileText, KeyRound, Loader2, LogOut, MonitorSmartphone, Share, SquarePlus, Trash2, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { signOut } from "@/app/(auth)/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadCsv, downloadXlsx } from "@/lib/data/export";
import { plural } from "@/lib/data/format";
import { deleteAccount, deleteAllData, friendlyError } from "@/lib/data/mutations";
import { toResultRow, type ResultRow } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/client";

export function AccountCard({ email }: { email: string | null }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast.error("Use at least 8 characters.");
    if (password !== confirm) return toast.error("The two passwords don't match.");
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Password not changed", { description: friendlyError(error) });
      return;
    }
    setPassword("");
    setConfirm("");
    toast.success("Password changed");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
        <CardDescription>
          Signed in as <span className="font-medium text-foreground">{email}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={change} className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <KeyRound className="size-4 text-muted-foreground" /> Change password
          </h3>
          <input type="email" autoComplete="username" value={email ?? ""} readOnly hidden />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="h-10"
              />
            </div>
          </div>
          <Button type="submit" variant="outline" disabled={busy || !password}>
            {busy && <Loader2 className="animate-spin" />} Update password
          </Button>
        </form>
        <form action={signOut} className="border-t pt-4">
          <Button type="submit" variant="ghost" className="-ml-2">
            <LogOut /> Sign out
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

async function fetchAllResults(): Promise<ResultRow[]> {
  const supabase = createClient();
  const rows: ResultRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("test_results").select("*").order("id").range(from, from + 999);
    if (error) throw new Error(friendlyError(error));
    rows.push(...(data ?? []).map(toResultRow));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export function ExportAllCard({ reports, results }: { reports: number; results: number }) {
  const [busy, setBusy] = useState<"csv" | "xlsx" | null>(null);
  const run = async (kind: "csv" | "xlsx") => {
    setBusy(kind);
    try {
      const rows = await fetchAllResults();
      if (!rows.length) {
        toast.info("There is nothing to export yet.");
        return;
      }
      if (kind === "csv") downloadCsv(rows, "asc");
      else await downloadXlsx(rows, "asc");
      toast.success(`Exported ${plural(rows.length, "result")}`);
    } catch (err) {
      toast.error("Export failed", { description: friendlyError(err) });
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="size-4 text-primary" /> Your data
        </CardTitle>
        <CardDescription>
          {plural(reports, "report")} and {plural(results, "result")} stored. Download the full master file, sorted by test
          type, test name and date.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void run("xlsx")} disabled={!!busy}>
          {busy === "xlsx" ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />} Excel
        </Button>
        <Button variant="outline" onClick={() => void run("csv")} disabled={!!busy}>
          {busy === "csv" ? <Loader2 className="animate-spin" /> : <FileText />} CSV
        </Button>
      </CardContent>
    </Card>
  );
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallCard() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MonitorSmartphone className="size-4 text-primary" /> Install the app
        </CardTitle>
        <CardDescription>Add Report Store to your home screen or desktop. It opens full screen like an app.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {prompt && (
          <Button
            onClick={async () => {
              await prompt.prompt();
              setPrompt(null);
            }}
          >
            <SquarePlus /> Install Report Store
          </Button>
        )}
        <ul className="space-y-2 text-muted-foreground">
          <li>
            <span className="font-medium text-foreground">Android (Chrome):</span> open the ⋮ menu, then{" "}
            <em>Install app</em> or <em>Add to home screen</em>.
          </li>
          <li>
            <span className="font-medium text-foreground">iPhone/iPad (Safari):</span> tap{" "}
            <Share className="inline size-3.5" aria-label="Share" /> Share, then <em>Add to Home Screen</em>.
          </li>
          <li>
            <span className="font-medium text-foreground">PC (Chrome or Edge):</span> click the install icon at the right of
            the address bar.
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}

function ConfirmDanger({
  trigger,
  title,
  description,
  word,
  action,
  onConfirm,
}: {
  trigger: React.ReactNode;
  title: string;
  description: string;
  word: string;
  action: string;
  onConfirm: () => Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog onOpenChange={(o) => !o && setTyped("")}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor={`confirm-${word}`}>
            Type <span className="font-mono font-semibold">{word}</span> to confirm
          </Label>
          <Input
            id={`confirm-${word}`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            className="h-10"
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={busy || typed.trim().toUpperCase() !== word}
            onClick={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />}
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function DangerZone() {
  const router = useRouter();
  return (
    <Card className="ring-destructive/30">
      <CardHeader>
        <CardTitle className="text-destructive">Danger zone</CardTitle>
        <CardDescription>These actions are permanent. Export your data first if you may need it.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <ConfirmDanger
          trigger={
            <Button variant="destructive">
              <Trash2 /> Delete all my data
            </Button>
          }
          title="Delete all reports and results?"
          description="Every report, result and scan in your account will be removed permanently. Your account stays so you can start again."
          word="DELETE"
          action="Delete everything"
          onConfirm={async () => {
            try {
              await deleteAllData(createClient());
              toast.success("All your data was deleted");
              router.push("/");
              router.refresh();
            } catch (err) {
              toast.error("Not deleted", { description: friendlyError(err) });
            }
          }}
        />
        <ConfirmDanger
          trigger={
            <Button variant="destructive">
              <UserX /> Delete my account
            </Button>
          }
          title="Delete your account?"
          description="Your account and everything in it will be removed permanently. You will be signed out."
          word="DELETE"
          action="Delete account"
          onConfirm={async () => {
            try {
              await deleteAccount(createClient());
              toast.success("Your account was deleted");
              router.replace("/login");
              router.refresh();
            } catch (err) {
              toast.error("Account not deleted", { description: friendlyError(err) });
            }
          }}
        />
      </CardContent>
    </Card>
  );
}
