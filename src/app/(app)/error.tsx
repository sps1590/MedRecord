"use client";

import { RefreshCw, TriangleAlert, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        {offline ? <WifiOff className="size-7" /> : <TriangleAlert className="size-7" />}
      </span>
      <h1 className="text-xl font-semibold">{offline ? "You're offline" : "Something went wrong"}</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {offline
          ? "Your records need an internet connection. Reconnect and try again."
          : "The page could not be loaded. Your saved data is safe."}
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted-foreground">Ref: {error.digest}</p>}
      <Button size="lg" className="mt-6 h-11" onClick={reset}>
        <RefreshCw /> Try again
      </Button>
    </div>
  );
}
