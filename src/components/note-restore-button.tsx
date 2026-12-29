"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { api, errorText } from "@/lib/client";

/** ইতিহাস-তালিকার একটি সংস্করণ ফিরিয়ে আনার বাটন (অ্যাডমিন) */
export function NoteRestoreButton({ noteId, revisionId }: { noteId: number; revisionId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function restore() {
    if (!confirm("এই সংস্করণের লেখা নোটে ফিরিয়ে আনবেন? বর্তমান লেখাটিও ইতিহাসে জমা হবে।")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/notes/${noteId}/restore`, "POST", { revisionId });
      router.push(`/notes/${noteId}`);
      router.refresh();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" className="btn btn-sm" onClick={restore} disabled={busy}>
        <RotateCcw className="size-4" aria-hidden />
        ফিরিয়ে আনুন
      </button>
      {error && (
        <span className="text-xs text-wrong" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
