"use client";

import { RotateCcw, Send, Sparkles } from "lucide-react";
import { InfinityLoader } from "@/components/logo";
import { useState } from "react";
import { api, errorText } from "@/lib/client";

type Phase = "waiting" | "busy" | "done" | "error";

/**
 * প্রশ্নের নিচে ‘AI-র মতামত’ বার — সমাস-নোটের অনুশীলন-বারের মতো ট্যাপ করে খুলে পড়া যায়।
 * খুললেই AI (নোট-সার্চ ও অনলাইন-যাচাইসহ) প্রশ্নটির ওপর নিরপেক্ষ মতামত দেয়;
 * চাইলে ওই প্রশ্ন নিয়ে নিজের প্রশ্নও লিখে জিজ্ঞেস করা যায়। প্রথম উত্তর ব্রাউজারে
 * ধরে রাখা হয়, যাতে বারবার খুললেও AI-র খরচ না বাড়ে।
 */
export function AiOpinion({ questionId, compact }: { questionId: number; compact?: boolean }) {
  const cacheKey = `ai-opinion:${questionId}`;
  const [phase, setPhase] = useState<Phase>("waiting");
  const [text, setText] = useState("");
  const [ask, setAsk] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");

  function cached(): string {
    try {
      return localStorage.getItem(cacheKey) ?? "";
    } catch {
      return "";
    }
  }

  async function ensure(force = false) {
    if (!force) {
      const known = cached();
      if (known) {
        setText(known);
        setPhase("done");
        return;
      }
    }
    setPhase("busy");
    setError("");
    try {
      const data = await api<{ explanation: string }>(
        `/api/questions/${questionId}/ai-explain`,
        "POST",
      );
      setText(data.explanation);
      try {
        localStorage.setItem(cacheKey, data.explanation);
      } catch {}
      setPhase("done");
    } catch (e) {
      setError(errorText(e));
      setPhase("error");
    }
  }

  async function submitAsk(event: React.FormEvent) {
    event.preventDefault();
    const question = ask.trim();
    if (!question || asking) return;
    setAsking(true);
    setAnswer("");
    setError("");
    try {
      const data = await api<{ explanation: string }>(
        `/api/questions/${questionId}/ai-explain`,
        "POST",
        { question },
      );
      setAnswer(data.explanation);
      setAsk("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAsking(false);
    }
  }

  return (
    <details
      className={`ai-bar ${compact ? "ai-bar-compact" : ""}`}
      onToggle={(event) => {
        if ((event.currentTarget as HTMLDetailsElement).open && phase === "waiting") ensure();
      }}
    >
      <summary>
        <Sparkles className="size-4 flex-none text-omr" aria-hidden />
        <span className="flex-1 font-semibold">কিউবি সহকারীর মতামত</span>
        {!compact && <span className="text-xs font-normal text-muted">নোট ও অনলাইন যাচাইসহ</span>}
      </summary>
      <div className="ai-bar-body">
        {phase === "busy" && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <InfinityLoader className="size-5" />
            কিউবি সহকারী নোট ও অনলাইন সোর্স মিলিয়ে যাচাই করছে… প্রায় ১০–৩০ সেকেন্ড।
          </p>
        )}
        {text && (
          <div>
            <p className="whitespace-pre-line break-words font-serif text-[15px] leading-relaxed">
              {text}
            </p>
            <button
              type="button"
              className="btn btn-line btn-sm mt-2"
              onClick={() => ensure(true)}
              disabled={phase === "busy"}
            >
              <RotateCcw className="size-4" aria-hidden />
              আবার যাচাই করুন
            </button>
          </div>
        )}
        <form onSubmit={submitAsk} className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor={`ai-ask-${questionId}`} className="sr-only">
            এই প্রশ্ন নিয়ে আপনার প্রশ্ন
          </label>
          <input
            id={`ai-ask-${questionId}`}
            type="text"
            className="ai-ask flex-1"
            value={ask}
            maxLength={400}
            placeholder="এই প্রশ্ন নিয়ে নিজের প্রশ্ন লিখুন (ঐচ্ছিক)…"
            onChange={(event) => setAsk(event.target.value)}
          />
          <button type="submit" className="btn btn-sm" disabled={asking || !ask.trim()}>
            {asking ? (
              <InfinityLoader className="size-5" />
            ) : (
              <Send className="size-4" aria-hidden />
            )}
            পাঠান
          </button>
        </form>
        {answer && (
          <div className="mt-3 rounded-md border border-omr-mark px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">কিউবি সহকারীর উত্তর</p>
            <p className="mt-1 whitespace-pre-line break-words font-serif">{answer}</p>
          </div>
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
