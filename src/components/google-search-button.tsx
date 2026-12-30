"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { bn, LETTERS } from "@/lib/format";

/**
 * প্রশ্ন + যে-পরীক্ষায়-এসেছে + অপশন ক্লিপবোর্ডে কপি করে নতুন-ট্যাবে ইউজারের-নিজের
 * লগইন-করা গুগলে সার্চ খোলা। ব্যাখ্যা ও সঠিক উত্তর কখনো যায় না — স্বতন্ত্র-যাচাইয়ের জন্য।
 * নতুন-ট্যাব খোলা হয় ক্লিকের-সময়-সিঙ্ক্রোনাসভাবে (পপআপ-ব্লকার এড়াতে), কপি পরে হয়।
 */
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
    <button type="button" onClick={search} className={className || "btn btn-line btn-sm px-2 text-xs"}>
      <Search className="size-3.5" aria-hidden />
      {copied ? "কপি হয়ে গুগল খুলেছে ✓" : "গুগল সার্চ"}
    </button>
  );
}
