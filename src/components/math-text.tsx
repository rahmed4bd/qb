"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { useEffect, useState, type ReactNode } from "react";

/** ল্যাটেক্স-রেন্ডারিং সেটিং: localStorage এ থাকে, <html data-latex> এ সিঙ্ক হয় */
export const LATEX_PREF = "latex-render";
const EVENT = "latex-render-change";

export function readLatexPref(): boolean {
  try {
    return localStorage.getItem(LATEX_PREF) === "1";
  } catch {
    return false;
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

/** লেখাকে "$...$" ধরে ভাগ করে গাণিতিক অংশ KaTeX দিয়ে রেন্ডার করা */
function Segments({ tex }: { tex: string }) {
  const parts: ReactNode[] = [];
  const re = /\$([^$]+)\$/g;
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tex))) {
    if (m.index > last) {
      parts.push(
        <span key={key++} className="whitespace-pre-line">
          {tex.slice(last, m.index)}
        </span>,
      );
    }
    let html: string;
    try {
      html = katex.renderToString(m[1], { throwOnError: false, strict: "ignore" });
    } catch {
      html = m[1];
    }
    parts.push(<span key={key++} dangerouslySetInnerHTML={{ __html: html }} />);
    last = re.lastIndex;
  }
  if (last < tex.length) {
    parts.push(
      <span key={key++} className="whitespace-pre-line">
        {tex.slice(last)}
      </span>,
    );
  }
  return <>{parts}</>;
}

type Props = {
  /** সাধারণ (প্লেইন) লেখা — ল্যাটেক্স বন্ধ থাকলে বা ল্যাটেক্স-রূপ না থাকলে এটাই দেখায় */
  text: string;
  /** $...$-সহ ল্যাটেক্স রূপ (ঐচ্ছিক) */
  tex?: string | null;
  className?: string;
};

/** সেটিং চালু থাকলে ল্যাটেক্স-রূপ (দেওয়া থাকলে), অন্যথায় প্লেইন লেখা দেখায় */
export function MathText({ text, tex, className }: Props) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(document.documentElement.dataset.latex === "1");
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  if (on && tex) {
    return (
      <span className={className}>
        <Segments tex={tex} />
      </span>
    );
  }
  return <span className={className}>{text}</span>;
}

/** ‘আমার’ পাতার সেটিংসে ব্যবহারযোগ্য টগল */
export function LatexSetting() {
  const [on, setOn] = useState(false);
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
        গাণিতিক রাশি ল্যাটেক্স স্টাইলে দেখাও
        <span className="block text-sm text-muted">
          প্রশ্ন, অপশন ও ব্যাখ্যার গাণিতিক অংশ পেশাদার গণিত-রূপে রেন্ডার হবে। বন্ধ থাকলে সাধারণ
          লেখাই দেখা যাবে।
        </span>
      </span>
    </label>
  );
}
