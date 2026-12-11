"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { ReportEditor, type EditorSuggestions, type PreviewPage } from "@/components/report-editor";
import { draftFromStored, type ReportDraft } from "@/lib/data/draft";
import { friendlyError, updateExistingReport } from "@/lib/data/mutations";
import type { ReportRow, ResultRow } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/client";

export function EditReport({
  report,
  results,
  pages,
  suggestions,
}: {
  report: ReportRow;
  results: ResultRow[];
  pages: PreviewPage[];
  suggestions: EditorSuggestions;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);
  const initial = useMemo(() => draftFromStored(report, results), [report, results]);

  const save = async (draft: ReportDraft) => {
    setSaving("Saving…");
    try {
      await updateExistingReport(createClient(), report.id, draft);
      toast.success("Changes saved");
      router.push(`/records/${report.id}`);
      router.refresh();
    } catch (err) {
      setSaving(null);
      toast.error("Not saved", { description: friendlyError(err) });
    }
  };

  return (
    <>
      <PageHeader title="Edit report" description="Change any detail or result. All results of this report are saved together." />
      <ReportEditor
        initial={initial}
        pages={pages}
        suggestions={suggestions}
        submitLabel="Save changes"
        saving={saving}
        onSave={(d) => void save(d)}
        onCancel={() => router.push(`/records/${report.id}`)}
      />
    </>
  );
}
