"use client";

import { useState } from "react";
import { Notebook } from "lucide-react";

/**
 * নোটটি NotebookLM (Gemini Notebook)-এ সোর্স হিসেবে যোগ করার সহায়ক।
 * NotebookLM-এর কোনো API নেই, তাই সরাসরি সোর্স ঢোকানো যায় না — এই বাটন
 * এক্সপোর্ট-লিংক কপি করে নোটবুক নতুন ট্যাবে খুলে দেয়; বাকিটা মাত্র দুই-ক্লিক:
 * Add source → Website → লিংক পেস্ট।
 */
export function NotebookLmButton({
  noteId,
  noteTitle,
  compact = false,
}: {
  noteId: number;
  noteTitle: string;
  /** তালিকা-কার্ডের জন্য ছোট রূপ: হিন্ট ছোট, লিংক-প্রদর্শন নেই */
  compact?: boolean;
}) {
  const [hint, setHint] = useState(false);
  const exportUrl = `/api/notes/${noteId}/export`;

  const open = () => {
    // পপ-আপ-ব্লকার এড়াতে আগে ট্যাব খুলি (ক্লিক-প্রসঙ্গেই), তারপর কপি
    window.open("https://notebook.google.com/", "_blank", "noopener,noreferrer");
    const copy = navigator.clipboard?.writeText(`${window.location.origin}${exportUrl}`);
    void (copy ?? Promise.reject())
      .then(() => setHint(true))
      .catch(() => setHint(true)); // কপি ব্যর্থ হলেও নিচে লিংকটি দেখায়
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={open}
        className={compact ? "btn btn-line btn-sm px-2" : "btn btn-line btn-sm"}
        title={`‘${noteTitle}’ নোটটি NotebookLM (Gemini Notebook)-এ সোর্স হিসেবে যোগ করুন`}
      >
        <Notebook className="size-4" aria-hidden />
        NotebookLM
      </button>
      {hint &&
        (compact ? (
          <span className="text-xs text-muted">লিংক কপি হয়েছে — নতুন ট্যাবে Add source → Website দিয়ে পেস্ট করুন</span>
        ) : (
          <span className="text-xs text-muted">
            নতুন নোটবুকে <strong>Add source → Website</strong> দিয়ে লিংকটি পেস্ট করুন:{" "}
            <a href={exportUrl} className="link break-all">
              {exportUrl}
            </a>
          </span>
        ))}
    </span>
  );
}
