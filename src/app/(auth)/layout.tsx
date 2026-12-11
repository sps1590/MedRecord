import { FileScan, LineChart, LockKeyhole, Sheet } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";

const POINTS = [
  { icon: FileScan, title: "Scan or upload", text: "Photos and PDFs are read on your own device. Nothing is sent to an AI service." },
  { icon: LineChart, title: "See the trend", text: "Every result is grouped by test, so changes over time are easy to spot." },
  { icon: Sheet, title: "Export anytime", text: "Download your full history as Excel or CSV for your doctor." },
  { icon: LockKeyhole, title: "Private by design", text: "Each account can only ever see its own reports." },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-glow grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r bg-sidebar/60 p-10 lg:flex xl:p-14">
        <Link href="/login" className="w-fit">
          <Brand />
        </Link>
        <div className="max-w-md space-y-8">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance xl:text-5xl">
            All your lab reports, organised in seconds.
          </h1>
          <ul className="space-y-5">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="text-sm text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">
          Report Store keeps records. It does not give medical advice.
        </p>
      </aside>

      <main className="flex flex-col items-center justify-center px-5 py-10 pt-safe sm:px-8">
        <div className="mb-8 lg:hidden">
          <Brand />
        </div>
        <div className="w-full max-w-sm">{children}</div>
        <p className="mt-10 text-center text-xs text-muted-foreground">
          <Link href="/privacy" className="underline-offset-4 hover:underline">
            Privacy notice
          </Link>
        </p>
      </main>
    </div>
  );
}
