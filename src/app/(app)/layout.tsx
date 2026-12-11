import { AppShell } from "@/components/app-shell";
import { TestHistoryProvider } from "@/components/test-history";
import { getCurrentUser } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Not awaited: the shell prerenders instantly and the email streams in behind a Suspense boundary.
  // Signed-out visitors never get here (src/proxy.ts), and every page query checks the user again.
  const emailPromise = getCurrentUser().then((u) => u?.email ?? null);
  return (
    <AppShell emailPromise={emailPromise}>
      <TestHistoryProvider>{children}</TestHistoryProvider>
    </AppShell>
  );
}
