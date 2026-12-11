import { FileQuestion } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <FileQuestion className="size-7" />
      </span>
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        This page or report doesn&apos;t exist, or it belongs to another account.
      </p>
      <Button asChild size="lg" className="mt-6 h-11">
        <Link href="/">Go home</Link>
      </Button>
    </div>
  );
}
