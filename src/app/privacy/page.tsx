import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";

export const metadata: Metadata = { title: "Privacy notice" };

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "What Report Store stores",
    body: [
      "Your email address and a protected (hashed) password, so you can sign in.",
      "The reports you save: hospital or lab name, date and time, an optional patient name, notes, and each test result with its unit, reference range and status.",
      "A compressed copy of each scan or the original PDF, so you can look at it later.",
    ],
  },
  {
    title: "How reports are read",
    body: [
      "Photos and PDFs are read inside your own browser. Report contents are not sent to any AI or text-recognition service.",
      "The first time you scan a photo, your browser downloads the free text-recognition engine (Tesseract) from a public code server (jsDelivr). Only the engine is downloaded; nothing about you or your report is sent.",
    ],
  },
  {
    title: "Who can see your data",
    body: [
      "Each account can only ever see its own reports. This is enforced by the database itself, not just by the app.",
      "The person who runs this Report Store installation is the database owner and can technically access stored data, as with any online service. Only use it if you trust them.",
      "Data is stored with Supabase (database and files, Mumbai region) and the app is served by Vercel.",
    ],
  },
  {
    title: "Cookies and tracking",
    body: ["Only the cookies needed to keep you signed in are used. There is no advertising, analytics or tracking."],
  },
  {
    title: "Your choices",
    body: [
      "Export everything to Excel or CSV at any time from Records or Settings.",
      "Delete a single report, all your data, or your whole account from Settings. Deletion is permanent.",
    ],
  },
  {
    title: "Not medical advice",
    body: [
      "Report Store keeps records. Automatic reading can make mistakes, and High/Low labels only compare a value with the range printed on the report. Always check against the original report and ask a qualified doctor about your results.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="bg-glow min-h-dvh">
      <div className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
        <div className="mb-10 flex items-center justify-between">
          <Brand />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Back
          </Link>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Privacy notice</h1>
        <p className="mt-2 text-muted-foreground">Plain-language summary of what happens to your health records.</p>
        <div className="mt-10 space-y-8">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h2 className="text-lg font-semibold">{s.title}</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
                {s.body.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
