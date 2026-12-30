"use client";

import { Check, Sparkles } from "lucide-react";
import { InfinityLoader } from "@/components/logo";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorText } from "@/lib/client";
import type { QuestionView } from "@/lib/questions";

type Phase = "idle" | "busy" | "done" | "saving" | "saved";

/** অ্যাডমিন: প্রশ্নের জন্য AI ব্যাখ্যা তৈরি করা এবং পছন্দ হলে স্থায়ী ব্যাখ্যা হিসেবে সেট করা */
export function AiExplain({ question }: { question: QuestionView }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  async function generate() {
    setPhase("busy");
    setError("");
    try {
      const data = await api<{ explanation: string }>(
        `/api/questions/${question.id}/ai-explain`,
        "POST",
      );
      setText(data.explanation);
      setPhase("done");
    } catch (e) {
      setError(errorText(e));
      setPhase("idle");
    }
  }

  async function save() {
    setPhase("saving");
    setError("");
    try {
      await api(`/api/questions/${question.id}/explanation`, "POST", { explanation: text });
      setPhase("saved");
      router.refresh();
    } catch (e) {
      setError(errorText(e));
      setPhase("done");
    }
  }

  if (phase === "saved") {
    return (
      <div className="mt-6 rounded-md bg-correct-tint px-4 py-3 text-sm font-semibold text-correct">
        কিউবি সহকারীর ব্যাখ্যাটি প্রশ্নের ব্যাখ্যা হিসেবে সেট হয়েছে।
      </div>
    );
  }

  return (
    <div className="mt-6 border-t border-omr-line pt-4">
      {phase === "idle" && (
        <button type="button" className="btn btn-line btn-sm" onClick={generate}>
          <Sparkles className="size-4" aria-hidden />
          কিউবি সহকারী দিয়ে ব্যাখ্যা তৈরি করুন
        </button>
      )}
      {phase === "busy" && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <InfinityLoader className="size-5" />
          কিউবি সহকারী ব্যাখ্যা লিখছে… প্রায় ১০–২০ সেকেন্ড লাগতে পারে।
        </p>
      )}
      {(phase === "done" || phase === "saving") && (
        <div className="rounded-md border border-omr-mark px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            কিউবি সহকারীর প্রস্তাব করা ব্যাখ্যা
          </p>
          <p className="mt-2 whitespace-pre-line break-words font-serif">{text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-sm"
              onClick={save}
              disabled={phase === "saving"}
            >
              <Check className="size-4" aria-hidden />
              ব্যাখ্যা হিসেবে সেট করুন
            </button>
            <button
              type="button"
              className="btn btn-line btn-sm"
              onClick={generate}
              disabled={phase === "saving"}
            >
              <Sparkles className="size-4" aria-hidden />
              আবার তৈরি করুন
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-wrong">
          {error}
        </p>
      )}
    </div>
  );
}
