"use client";

import { Check, Eraser, Eye, EyeOff, LayoutGrid, List, Printer, Rows3, Sparkles, ZoomOut } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { QuestionItem } from "@/components/question-item";
import { questionKey } from "@/lib/format";
import type { QuestionView } from "@/lib/questions";

/**
 * প্রশ্নপত্র-নির্মাতার ক্লায়েন্ট-শেল:
 * - নির্বাচিত প্রশ্নের কার্ট (ব্রাউজার-স্টোরেজে থাকে)
 * - উত্তর দেখান/লুকান, লিস্ট ও ২-কলাম শিট ভিউ, ফিট-মোড, ডুপ্লিকেট বাদ
 * - নিচে আটকে থাকা বার: নির্বাচন-গোনা ও প্রশ্নপত্র তৈরি
 */

type BuilderState = {
  cart: number[];
  toggle: (id: number) => void;
  addMany: (ids: number[]) => void;
  clearAll: () => void;
  showAnswers: boolean;
  setShowAnswers: (v: boolean) => void;
  sheet: boolean;
  setSheet: (v: boolean) => void;
  fit: boolean;
  setFit: (v: boolean) => void;
  dedupe: boolean;
  setDedupe: (v: boolean) => void;
  ready: boolean;
};

const Ctx = createContext<BuilderState | null>(null);
const STORAGE = "qb_builder_cart";
const MAX = 200;

function useBuilder(): BuilderState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("BuilderProvider-এর ভেতরে থাকতে হবে");
  return ctx;
}

export function BuilderProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<number[]>([]);
  const [showAnswers, setShowAnswers] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [fit, setFit] = useState(false);
  const [dedupe, setDedupe] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE);
      const ids = raw ? JSON.parse(raw) : [];
      // সংরক্ষিত কার্ট মাউন্টের পরেই একবার হাইড্রেট — SSR-এ স্টোরেজ পড়া যায় না
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(ids)) setCart(ids.filter((x) => typeof x === "number").slice(0, MAX));
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
  }, []);

  const update = (next: number[]) => {
    setCart(next);
    try {
      window.localStorage.setItem(STORAGE, JSON.stringify(next));
    } catch {}
  };

  const value: BuilderState = {
    cart,
    ready,
    toggle: (id) => update(cart.includes(id) ? cart.filter((x) => x !== id) : [...cart, id].slice(0, MAX)),
    addMany: (ids) => update([...new Set([...cart, ...ids])].slice(0, MAX)),
    clearAll: () => update([]),
    showAnswers,
    setShowAnswers,
    sheet,
    setSheet,
    fit,
    setFit,
    dedupe,
    setDedupe,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function Tool({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
        on ? "border-omr bg-omr text-white" : "border-omr-mark bg-white text-ink hover:bg-omr-tint"
      }`}
    >
      {children}
    </button>
  );
}

/** টুলবার + প্রশ্ন-তালিকা; ফিল্টার-বদলে নির্বাচন অটুট থাকে */
export function BuilderList({
  rows,
  saved,
  signedIn,
}: {
  rows: QuestionView[];
  saved: Set<number>;
  signedIn: boolean;
}) {
  const b = useBuilder();
  const shown = useMemo(() => {
    if (!b.dedupe) return rows;
    const seen = new Set<string>();
    return rows.filter((q) => {
      const key = questionKey(q.text, q.type === "mcq" ? q.options : [q.answer]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [rows, b.dedupe]);

  const pageIds = shown.map((q) => q.id);

  return (
    <div className={b.fit ? "builder-fit" : undefined}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Tool on={b.showAnswers} onClick={() => b.setShowAnswers(!b.showAnswers)}>
          {b.showAnswers ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {b.showAnswers ? "উত্তর লুকান" : "উত্তর দেখান"}
        </Tool>
        <Tool on={b.sheet} onClick={() => b.setSheet(!b.sheet)}>
          {b.sheet ? <List className="size-4" aria-hidden /> : <LayoutGrid className="size-4" aria-hidden />}
          {b.sheet ? "লিস্ট ভিউ" : "২-কলাম শিট ভিউ"}
        </Tool>
        <Tool on={b.fit} onClick={() => b.setFit(!b.fit)}>
          <ZoomOut className="size-4" aria-hidden />
          ⚡ ১ পেজে ১৫+ ফিট মোড
        </Tool>
        <Tool on={b.dedupe} onClick={() => b.setDedupe(!b.dedupe)}>
          <Rows3 className="size-4" aria-hidden />
          ডুপ্লিকেট বাদ দিন
        </Tool>
        <button
          type="button"
          onClick={() => b.addMany(pageIds)}
          className="flex min-h-9 items-center gap-1.5 rounded-full border border-omr-mark bg-white px-3 text-sm hover:bg-omr-tint"
        >
          <Check className="size-4" aria-hidden />
          সব নির্বাচন (এই পাতা)
        </button>
        <button
          type="button"
          onClick={b.clearAll}
          className="flex min-h-9 items-center gap-1.5 rounded-full border border-omr-mark bg-white px-3 text-sm hover:bg-omr-tint"
        >
          <Eraser className="size-4" aria-hidden />
          সব মুছুন
        </button>
        <span className="ml-auto flex items-center gap-1.5 rounded-full bg-omr-tint px-3 py-1 text-sm font-semibold text-omr">
          <Sparkles className="size-4" aria-hidden />
          কিউবিজ্ঞানী শীঘ্রই প্রশ্ন তৈরি করবে
        </span>
      </div>

      <div className={`builder-list grid gap-4 ${b.sheet ? "builder-sheet xl:grid-cols-2" : "grid-cols-1"}`}>
        {shown.map((q, i) => (
          <div
            key={q.id}
            className={`builder-card relative rounded-lg border p-3 sm:p-4 ${
              b.cart.includes(q.id) ? "border-omr bg-omr-tint/60" : "border-omr-line bg-white"
            }`}
          >
            <label className="absolute left-1.5 top-1.5 z-10 flex cursor-pointer items-center gap-1 rounded bg-white/85 px-1 text-xs text-muted">
              <input
                type="checkbox"
                className="size-4 accent-omr"
                checked={b.cart.includes(q.id)}
                onChange={() => b.toggle(q.id)}
                aria-label={`প্রশ্ন ${i + 1} নির্বাচন`}
              />
              {b.cart.includes(q.id) ? <Check className="size-3.5 text-omr" aria-hidden /> : null}
            </label>
            <QuestionItem question={q} number={i + 1} saved={saved.has(q.id)} signedIn={signedIn} revealCorrect={b.showAnswers} />
          </div>
        ))}
        {b.dedupe && shown.length < rows.length && (
          <p className="text-sm text-muted">এই পাতা থেকে {rows.length - shown.length}টি ডুপ্লিকেট বাদ পড়েছে।</p>
        )}
      </div>
    </div>
  );
}

/** নিচে আটকে থাকা নির্বাচন-বার */
export function BuilderBar() {
  const b = useBuilder();
  const n = b.cart.length;
  const href = n > 0 ? `/builder/print?ids=${b.cart.slice(0, MAX).join(",")}` : "#";
  return (
    <div className="no-print fixed inset-x-0 bottom-16 z-30 border-t border-omr-line bg-white/95 px-3 py-2 shadow-lg backdrop-blur md:bottom-0">
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <span className="flex items-center gap-2 font-semibold">
          <span className="rounded-full bg-omr px-2.5 py-0.5 text-white">{n}</span>
          নির্বাচিত প্রশ্ন
        </span>
        <span className="hidden text-sm text-muted sm:inline">
          {n > 0 ? "প্রশ্নপত্র প্রিন্ট প্রিভিউ ও OMR শিট প্রস্তুত" : "প্রশ্নের পাশের বাক্সে টিক দিয়ে নির্বাচন করুন"}
        </span>
        <Link
          href={href}
          aria-disabled={n === 0}
          className={`btn btn-primary btn-sm ml-auto ${n === 0 ? "pointer-events-none opacity-40" : ""}`}
        >
          <Printer className="size-4" aria-hidden />
          প্রশ্নপত্র তৈরি করুন ({n}) →
        </Link>
      </div>
    </div>
  );
}
