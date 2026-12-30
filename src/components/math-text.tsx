"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { useEffect, useState, type ReactNode } from "react";

/** ল্যাটেক্স-রেন্ডারিং সেটিং: localStorage এ থাকে, <html data-latex> এ সিঙ্ক হয় */
export const LATEX_PREF = "latex-render";
const EVENT = "latex-render-change";

/** ডিফল্টে ল্যাটেক্স চালু; সেটিংস থেকে স্পষ্টভাবে বন্ধ করলে (localStorage "0") প্লেইন দেখায় */
export function readLatexPref(): boolean {
  try {
    return localStorage.getItem(LATEX_PREF) !== "0";
  } catch {
    return true;
  }
}

export function applyLatexPref(on: boolean) {
  document.documentElement.dataset.latex = on ? "1" : "0";
  try {
    localStorage.setItem(LATEX_PREF, on ? "1" : "0");
  } catch {
    /* ব্যক্তিগত-মোড ইত্যাদিতে localStorage বন্ধ থাকতে পারে */
  }
  window.dispatchEvent(new Event(EVENT));
}

function katexHtml(tex: string): string {
  try {
    return katex.renderToString(tex, { throwOnError: false, strict: "ignore" });
  } catch {
    return tex;
  }
}

/** "$...$" ধরে ভাগ করে গাণিতিক অংশ KaTeX দিয়ে রেন্ডার */
function renderMath(src: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = /\$([^$]+)\$/g;
  while ((m = re.exec(src))) {
    if (m.index > last) {
      parts.push(
        <span key={`t${m.index}`} className="whitespace-pre-line">
          {src.slice(last, m.index)}
        </span>,
      );
    }
    parts.push(
      <span key={`k${m.index}`} dangerouslySetInnerHTML={{ __html: katexHtml(m[1]) }} />,
    );
    last = re.lastIndex;
  }
  if (last < src.length) {
    parts.push(
      <span key={`t${last}`} className="whitespace-pre-line">
        {src.slice(last)}
      </span>,
    );
  }
  return parts;
}

/** ![বর্ণনা](ঠিকানা) ধরে ছবি, বাকি অংশ গণিত-বিভাজনে যায় */
function renderRich(src: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push(...renderMath(src.slice(last, m.index)));
    out.push(
      <img
        key={`img${m.index}`}
        src={m[2]}
        alt={m[1]}
        loading="lazy"
        className="my-2 block max-w-full rounded-md border border-omr-line"
      />,
    );
    last = re.lastIndex;
  }
  if (last < src.length) out.push(...renderMath(src.slice(last)));
  return out;
}

function Segments({ tex }: { tex: string }) {
  return <>{renderRich(tex)}</>;
}

type Props = {
  /** সাধারণ (প্লেইন) লেখা — ল্যাটেক্স বন্ধ থাকলে এটাই দেখায় */
  text: string;
  /** $...$-সহ ল্যাটেক্স রূপ (ঐচ্ছিক; না দিলে text নিজেই $...$ খুঁজে রেন্ডার হয়) */
  tex?: string | null;
  className?: string;
};

/** ডিফল্টে ল্যাটেক্স-রূপ রেন্ডার করে (tex থাকলে tex, না-থাকলে text-এর ভেতরের $...$); বন্ধ করলে প্লেইন */
export function MathText({ text, tex, className }: Props) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const sync = () => setOn(document.documentElement.dataset.latex !== "0");
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  if (on) {
    return (
      <span className={className}>
        <Segments tex={tex ?? text} />
      </span>
    );
  }
  return <span className={className}>{text}</span>;
}

/** ‘আমার’ পাতার সেটিংসে ব্যবহারযোগ্য টগল (ডিফল্ট চালু; বন্ধ করলে কাঁচা লেখা) */
export function LatexSetting() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(readLatexPref()), []);
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          applyLatexPref(e.target.checked);
        }}
        className="mt-1 size-5 accent-omr"
      />
      <span>
        গাণিতিক রাশি ল্যাটেক্স স্টাইলে দেখাও <span className="text-sm text-muted">(ডিফল্টে চালু)</span>
        <span className="block text-sm text-muted">
          প্রশ্ন, অপশন ও ব্যাখ্যার গাণিতিক অংশ পেশাদার গণিত-রূপে রেন্ডার হয়। বন্ধ করলে কাঁচা লেখা
          ($...$ সহ) দেখা যাবে।
        </span>
      </span>
    </label>
  );
}
