"use client";

import Link from "next/link";
import { LockKeyhole, Send, Sparkles } from "lucide-react";
import { InfinityLoader } from "@/components/logo";
import { useState } from "react";
import { api, errorText } from "@/lib/client";

type Exchange = { question: string; answer: string };

/**
 * নোট-পাতার ‘AI-কে প্রশ্ন করুন’ বার — প্রশ্ন-তালিকার AI-বারের মতোই
 * details/summary ধাঁচের। কেবল লগইন করা ব্যবহারকারীরা প্রশ্ন করতে পারেন।
 */
export function AiNoteBar({
  noteId,
  noteTitle,
  signedIn,
}: {
  noteId: number;
  noteTitle: string;
  signedIn: boolean;
}) {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const ask = question.trim();
    if (!ask || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await api<{ answer: string }>(`/api/notes/${noteId}/ai`, "POST", {
        question: ask,
      });
      setExchanges((prev) => [...prev, { question: ask, answer: data.answer }]);
      setQuestion("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="ai-bar ai-bar-note">
      <summary>
        <Sparkles className="size-4 flex-none text-omr" aria-hidden />
        <span className="flex-1 font-semibold">কিউবি সহকারীকে প্রশ্ন করুন</span>
        {!signedIn && (
          <span className="inline-flex items-center gap-1 text-xs font-normal text-muted">
            <LockKeyhole className="size-3.5" aria-hidden />
            লগইন প্রয়োজন
          </span>
        )}
      </summary>
      <div className="ai-bar-body">
        {!signedIn ? (
          <p className="text-sm">
            এই নোট (<span className="font-semibold">{noteTitle}</span>) নিয়ে যে-কোনো প্রশ্ন করতে{" "}
            <Link href={`/login?next=/notes/${noteId}`} className="link">
              লগইন
            </Link>{" "}
            করুন। কিউবি সহকারী নোটের প্রাসঙ্গিক অংশ খুঁজে মিলিয়ে উত্তর দেবে, প্রয়োজনে অনলাইন সোর্সও দেখবে।
          </p>
        ) : (
          <>
            <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
              <label htmlFor={`ai-note-ask-${noteId}`} className="sr-only">
                নোট নিয়ে আপনার প্রশ্ন
              </label>
              <input
                id={`ai-note-ask-${noteId}`}
                type="text"
                className="ai-ask flex-1"
                value={question}
                maxLength={400}
                placeholder="যেমন: অভিশ্রুতি আর স্বরভক্তির পার্থক্য কী?"
                onChange={(event) => setQuestion(event.target.value)}
              />
              <button type="submit" className="btn btn-sm" disabled={busy || !question.trim()}>
                {busy ? (
                  <InfinityLoader className="size-5" />
                ) : (
                  <Send className="size-4" aria-hidden />
                )}
                পাঠান
              </button>
            </form>
            <p className="mt-1.5 text-xs text-muted">
              উত্তর আসতে ১০–৩০ সেকেন্ড লাগতে পারে। কিউবি সহকারী নোটের অংশ মিলিয়ে উত্তর দেয় — তবু পরীক্ষার
              আগে মূল বই মিলিয়ে নেবেন।
            </p>
            {exchanges.map((exchange, i) => (
              <div
                key={`${i}-${exchange.question}`}
                className="mt-3 rounded-md border border-omr-line bg-omr-tint px-3 py-2"
              >
                <p className="text-sm font-semibold text-omr">প্র: {exchange.question}</p>
                <p className="mt-1 whitespace-pre-line break-words font-serif text-[15px] leading-relaxed">
                  {exchange.answer}
                </p>
              </div>
            ))}
          </>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-wrong">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
