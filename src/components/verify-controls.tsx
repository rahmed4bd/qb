"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardPaste, PenLine, Play, Sparkles, WandSparkles } from "lucide-react";
import { bn } from "@/lib/format";

type Summary = {
  processed: number;
  match: number;
  disagree: number;
  uncertain: number;
  failed: number;
  remaining: number;
  timeCapped: boolean;
};

/** এক ব্যাচ AI-সত্যায়ন চালানো */
export function VerifyRunButton({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ limit: 20 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || "ব্যাচ চালানো যায়নি।");
      setSummary(data as Summary);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "অজানা সমস্যা।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={run} disabled={busy || disabled} className="btn btn-line btn-sm self-start">
        <Play className="size-4" aria-hidden />
        {busy ? "যাচাই চলছে… (১–৩ মিনিট)" : "২০টি প্রশ্ন অনলাইনে যাচাই করুন"}
      </button>
      {summary && (
        <p className="text-sm text-muted">
          যাচাই হয়েছে {bn(summary.processed)}ট — মিল {bn(summary.match)}, অমিল{" "}
          <strong className={summary.disagree ? "text-red-600" : ""}>{bn(summary.disagree)}</strong>, অনিশ্চিত{" "}
          {bn(summary.uncertain)}, ব্যর্থ {bn(summary.failed)}; বাকি {bn(summary.remaining)}ট
          {summary.timeCapped ? " (সময়সীমায় থেমেছে)" : ""}।
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

/** অমিল-চেক 'resolved' চিহ্নিত করা */
export function VerifyResolveButton({ checkId }: { checkId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const resolve = async () => {
    setBusy(true);
    try {
      await fetch("/api/admin/verify", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ checkId }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={resolve} disabled={busy} className="btn btn-line btn-sm px-2 text-xs">
      <Check className="size-3.5" aria-hidden />
      দেখা হয়েছে
    </button>
  );
}

/** AI-র সোর্স-সহ ব্যাখ্যা পছন্দ হলে প্রশ্নে অ্যাড করা */
export function VerifyAcceptButton({ checkId }: { checkId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const accept = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/verify", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ checkId, action: "accept" }),
      });
      if (response.ok) setDone(true);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={accept} disabled={busy || done} className="btn btn-sm px-2 text-xs">
      <Sparkles className="size-3.5" aria-hidden />
      {done ? "ব্যাখ্যা অ্যাড হয়েছে" : busy ? "অ্যাড হচ্ছে…" : "এই ব্যাখ্যা প্রশ্নে অ্যাড করুন"}
    </button>
  );
}

/** AI-র চিহ্নিত একটি ছোট-ভুলের (বানান/স্পেস/যতি) সংশোধন-প্রস্তাব গ্রহণ → প্রশ্নে প্রয়োগ */
export function VerifyFixButton({ checkId, issueIndex }: { checkId: number; issueIndex: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const apply = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/verify", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ checkId, action: "apply_fix", issueIndex }),
      });
      if (response.ok) setDone(true);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={apply} disabled={busy || done} className="btn btn-line btn-sm px-2 text-xs">
      <PenLine className="size-3.5" aria-hidden />
      {done ? "সংশোধন হয়েছে" : busy ? "সংশোধন হচ্ছে…" : "সংশোধন গ্রহণ করুন"}
    </button>
  );
}

/** এক চেকের সব ছোট-ভুলের সংশোধন একসাথে গ্রহণ */
export function VerifyAllFixesButton({ checkId }: { checkId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const applyAll = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/verify", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ checkId, action: "apply_all_fixes" }),
      });
      if (response.ok) setDone(true);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={applyAll} disabled={busy || done} className="btn btn-sm px-2 text-xs">
      <WandSparkles className="size-3.5" aria-hidden />
      {done ? "সব সংশোধন প্রয়োগ হয়েছে" : busy ? "প্রয়োগ হচ্ছে…" : "সব সংশোধন একসাথে গ্রহণ করুন"}
    </button>
  );
}

/**
 * অ্যাডমিন গুগল-সার্চে পাওয়া ব্যাখ্যা হুবহু প্রশ্নে বসানো — যেমন-পেস্ট তেমন-সংরক্ষণ।
 * ঐচ্ছিক সূত্র-লিংক দিলে ব্যাখ্যার শেষে "সূত্র: …" লাইন যোগ হয়; পুরনো ব্যাখ্যা বদলে যায়।
 */
export function SetExplanationButton({ checkId }: { checkId: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/verify", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ checkId, action: "set_explanation", explanation: text, sourceUrl: url }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(data?.message || "বসানো যায়নি।");
      setDone(true);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "অজানা সমস্যা।");
    } finally {
      setBusy(false);
    }
  };

  if (done && !open) {
    return <span className="text-xs font-semibold text-green-700">ব্যাখ্যা বসানো হয়েছে ✓</span>;
  }

  return (
    <div className="flex w-full flex-col gap-1.5">
      <button type="button" onClick={() => setOpen(!open)} className="btn btn-line btn-sm w-fit px-2 text-xs">
        <ClipboardPaste className="size-3.5" aria-hidden />
        {open ? "প্যানেল বন্ধ করুন" : "নিজের ব্যাখ্যা বসান"}
      </button>
      {open && (
        <div className="flex w-full flex-col gap-1.5 rounded-md border border-omr-line bg-white px-3 py-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="গুগল-সার্চে পাওয়া ব্যাখ্যা এখানে পেস্ট করুন — হুবহু এমনই প্রশ্নে বসবে"
            className="w-full rounded border border-omr-line px-2 py-1.5 text-sm"
          />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="সূত্রের লিংক (ঐচ্ছিক) — https://…"
            className="w-full rounded border border-omr-line px-2 py-1.5 text-xs"
          />
          <p className="text-xs text-muted">পুরনো ব্যাখ্যা সম্পূর্ণ বদলে যাবে; সূত্র দিলে শেষে "সূত্র: লিংক" যোগ হবে।</p>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy || text.trim().length < 10} className="btn btn-sm px-2 text-xs">
              {busy ? "বসানো হচ্ছে…" : "বসিয়ে দিন"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-line btn-sm px-2 text-xs">
              বাতিল
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * প্রশ্ন + যে-পরীক্ষায়-এসেছে + অপশন ক্লিপবোর্ডে কপি করে নতুন-ট্যাবে ইউজারের-নিজের
 * লগইন-করা গুগলে সার্চ খোলা। ব্যাখ্যা ও সঠিক উত্তর কখনো যায় না — স্বতন্ত্র-ম্যানুয়াল-যাচাইয়ের জন্য।
 * নতুন-ট্যাব খোলা হয় ক্লিকের-সময়-সিঙ্ক্রোনাসভাবে (পপআপ-ব্লকার এড়াতে), কপি পরে হয়।
 */
export { GoogleSearchButton } from "@/components/google-search-button";
