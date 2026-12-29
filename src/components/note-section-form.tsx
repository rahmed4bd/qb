"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { api, errorText } from "@/lib/client";

type Props = {
  noteId: number;
  noteTitle: string;
  anchor: string;
  heading: string;
  initialContent: string;
};

/** উইকিপিডিয়া-ধাঁচে এক সেকশনের লেখা বদলানোর সাধারণ সম্পাদক */
export function NoteSectionForm({ noteId, noteTitle, anchor, heading, initialContent }: Props) {
  const router = useRouter();
  const [content, setContent] = useState(initialContent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/api/notes/${noteId}/section`, "PUT", { anchor, content });
      router.push(`/notes/${noteId}`);
      router.refresh();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <p className="text-sm text-muted">
        <span className="font-semibold text-omr">{noteTitle}</span> নোটের{" "}
        <span className="font-semibold">“{heading}”</span> অংশটি সম্পাদনা করছেন। শিরোনামটি বদলাবেন না —
        শুধু এর নিচের লেখাটি ঠিক রাখুন।
      </p>

      <div>
        <label className="label" htmlFor="section-content">
          এই অংশের লেখা (HTML; h4/p/ul/ol/table/details/strong/em ব্যবহার করা যায়)
        </label>
        <textarea
          id="section-content"
          className="field min-h-96 font-mono text-sm"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          spellCheck={false}
        />
        <p className="mt-1 text-xs text-muted">
          সংরক্ষণের আগে যা লিখছেন তা ভালো করে পড়ে নিন — নোট সবার পড়ার জন্য। আগের সংস্করণ
          নোটের <Link href={`/notes/${noteId}/history`} className="link">ইতিহাস</Link>-এ জমা থাকে।
        </p>
      </div>

      {error && (
        <p className="text-sm text-wrong" role="alert">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          সংরক্ষণ করুন
        </button>
        <Link href={`/notes/${noteId}`} className="btn btn-line">
          বাতিল
        </Link>
      </div>
    </form>
  );
}
