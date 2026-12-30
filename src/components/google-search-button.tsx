"use client";

import { ExternalLink, Maximize2, Minimize2, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { bn, LETTERS } from "@/lib/format";

/**
 * গুগল-সার্চ বাটন। NEXT_PUBLIC_GOOGLE_CSE_CX সেট থাকলে (Programmable Search Engine,
 * "Search the entire web" চালু) নতুন-ট্যাবে-না-গিয়ে প্রশ্নের নিচেই ইনলাইন-প্যানেলে আসল-গুগল-ফল
 * দেখায় — ব্যাখ্যা-অংশের-মতো; চাইলে বড় (পূর্ণ-পর্দা) করা যায়। cx না-থাকলে আগের-মতো
 * ক্লিপবোর্ডে-কপি + নতুন-ট্যাব। ব্যাখ্যা ও সঠিক উত্তর কোয়েরিতে কখনো যায় না।
 */

const CX = process.env.NEXT_PUBLIC_GOOGLE_CSE_CX || "";

type CseElement = { execute: (query: string) => void };
type CseApi = {
  search: {
    cse: {
      element: {
        render: (options: Record<string, unknown>) => void;
        getElement: (gname: string) => CseElement | undefined;
      };
    };
  };
};
declare global {
  interface Window {
    google?: CseApi;
  }
}

let cseScript: Promise<void> | null = null;
/** CSE-এলিমেন্ট-স্ক্রিপ্ট পেজে একবারই লোড */
function loadCseScript(): Promise<void> {
  if (cseScript) return cseScript;
  cseScript = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://cse.google.com/cse/cse.js?cx=${encodeURIComponent(CX)}`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("cse-load-failed"));
    document.head.appendChild(script);
  });
  return cseScript;
}

/** ছবি-মার্কডাউন বাদ এবং ল্যাটেক্স-$ খোলা — কোয়েরিতে কাঁচা মার্কআপ যাবে না */
function clean(s: string): string {
  return s.replace(/\s*!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\$([^$]*)\$/g, "$1");
}

function buildQuery(text: string, options: string[], source: string): string {
  return [
    clean(text),
    ...options.map((option, i) => `${LETTERS[i] ?? bn(i + 1)}) ${clean(option)}`),
    source ? `(${source})` : "",
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 1200);
}

export function GoogleSearchButton({
  text,
  options,
  source,
  className,
}: {
  text: string;
  options: string[];
  source: string;
  /** ডিফল্ট বর্ডারযুক্ত-ছোট-বাটন; প্রয়োজনে কলার নিজের ক্লাস দেয় */
  className?: string;
}) {
  const query = useMemo(() => buildQuery(text, options, source), [text, options, source]);
  const [open, setOpen] = useState(false);
  const [big, setBig] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const holderId = useMemo(() => `qb-cse-${Math.random().toString(36).slice(2, 10)}`, []);
  const inline = CX.length > 0;

  const copyQuery = () => {
    navigator.clipboard
      .writeText(query)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => {
        // ক্লিপবোর্ড-অনুমতি না-পেলেও বাকি-কাজ চলবে
      });
  };

  const openNewTab = () => {
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
  };

  // ইনলাইন-প্যানেল খুললে CSE-এলিমেন্ট বসিয়ে কোয়েরি স্বয়ংক্রিয়-চালানো
  useEffect(() => {
    if (!open || !inline) return;
    let cancelled = false;
    setFailed(false);
    copyQuery();
    loadCseScript()
      .then(() => {
        if (cancelled) return;
        const api = window.google;
        if (!api) {
          setFailed(true);
          return;
        }
        try {
          api.search.cse.element.render({
            div: holderId,
            tag: "searchresults-only",
            gname: holderId,
            attributes: { linkTarget: "_blank" },
          });
          const element = api.search.cse.element.getElement(holderId);
          if (element) element.execute(query);
          else setTimeout(() => api.search.cse.element.getElement(holderId)?.execute(query), 400);
        } catch {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inline, query, holderId]);

  if (!inline) {
    // cx নেই → আগের-আচরণ: কপি + নতুন-ট্যাব
    return (
      <button
        type="button"
        onClick={() => {
          copyQuery();
          openNewTab();
        }}
        className={className || "btn btn-line btn-sm px-2 text-xs"}
      >
        <Search className="size-3.5" aria-hidden />
        {copied ? "কপি হয়ে গুগল খুলেছে ✓" : "গুগল সার্চ"}
      </button>
    );
  }

  return (
    <div className="w-full">
      <button type="button" onClick={() => setOpen(!open)} className={className || "btn btn-line btn-sm px-2 text-xs"}>
        <Search className="size-3.5" aria-hidden />
        {open ? (copied ? "কপি হয়েছে ✓ — ফল বন্ধ করুন" : "গুগল-ফল বন্ধ করুন") : "গুগল সার্চ"}
      </button>
      {open && (
        <>
          {big && <div className="fixed inset-0 z-[55] bg-black/40" onClick={() => setBig(false)} aria-hidden />}
          <div
            className={
              big
                ? "fixed inset-x-3 top-6 bottom-4 z-[60] flex flex-col overflow-hidden rounded-xl border border-omr-line bg-white shadow-2xl"
                : "mt-2 rounded-lg border border-omr-line bg-white"
            }
          >
            <div className={`flex flex-wrap items-center gap-2 ${big ? "px-3 py-2" : "px-3 pt-2"}`}>
              <span className="min-w-0 flex-1 truncate text-xs text-muted">
                <Search className="mr-1 inline size-3" aria-hidden />
                {query.slice(0, 90)}…
              </span>
              <button type="button" onClick={() => setBig(!big)} className="btn btn-line btn-sm px-2 text-xs">
                {big ? <Minimize2 className="size-3.5" aria-hidden /> : <Maximize2 className="size-3.5" aria-hidden />}
                {big ? "ছোট করুন" : "বড় করুন"}
              </button>
              <button type="button" onClick={openNewTab} className="btn btn-line btn-sm px-2 text-xs">
                <ExternalLink className="size-3.5" aria-hidden />
                নতুন-ট্যাব
              </button>
              {!big && (
                <button type="button" onClick={() => setOpen(false)} className="btn btn-line btn-sm px-2 text-xs">
                  <X className="size-3.5" aria-hidden />
                  বন্ধ
                </button>
              )}
            </div>
            <div className={big ? "min-h-0 flex-1 overflow-y-auto px-2 pb-2" : "h-[420px] overflow-y-auto px-2 pb-2"}>
              {failed ? (
                <p className="px-2 py-6 text-sm text-muted">
                  গুগল-ফল এখানে দেখানো যায়নি (লোড/কোটা-সমস্যা হতে পারে) — উপরের "নতুন-ট্যাব" বাটনে সার্চটি খুলবে।
                </p>
              ) : (
                <div id={holderId} />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
