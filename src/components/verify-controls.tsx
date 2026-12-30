"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, PenLine, Play, Search, Sparkles, WandSparkles } from "lucide-react";
import { bn, LETTERS } from "@/lib/format";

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
 * প্রশ্ন + যে-পরীক্ষায়-এসেছে + অপশন ক্লিপবোর্ডে কপি করে নতুন-ট্যাবে ইউজারের-নিজের
 * লগইন-করা গুগলে সার্চ খোলা। ব্যাখ্যা ও সঠিক উত্তর কখনো যায় না — স্বতন্ত্র-ম্যানুয়াল-যাচাইয়ের জন্য।
 * নতুন-ট্যাব খোলা হয় ক্লিকের-সময়-সিঙ্ক্রোনাসভাবে (পপআপ-ব্লকার এড়াতে), কপি পরে হয়।
 */
export function GoogleSearchButton({ text, options, source }: { text: string; options: string[]; source: string }) {
  const [copied, setCopied] = useState(false);

  const search = () => {
    const query = [
      text,
      ...options.map((option, i) => `${LETTERS[i] ?? bn(i + 1)}) ${option}`),
      source ? `(${source})` : "",
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 1500);
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
    navigator.clipboard
      .writeText(query)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => {
        // ক্লিপবোর্ড-অনুমতি না-পেলেও সার্চ-ট্যাব খুলে গেছে
      });
  };

  return (
    <button type="button" onClick={search} className="btn btn-line btn-sm px-2 text-xs">
      <Search className="size-3.5" aria-hidden />
      {copied ? "কপি হয়ে গুগল খুলেছে ✓" : "গুগল সার্চ"}
    </button>
  );
}
