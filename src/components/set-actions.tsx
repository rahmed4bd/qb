"use client";

import { Link2, Printer, Timer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorText } from "@/lib/client";
import { bn } from "@/lib/format";

/** সেট-পেজের অ্যাকশন: লিঙ্ক-কপি, প্রিন্ট/PDF, মক-পরীক্ষা (সময়+কাটা বেছে) */
export function SetActions({ slug, count, signedIn }: { slug: string; count: number; signedIn: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [minutes, setMinutes] = useState(count);
  const [negative, setNegative] = useState(0);
  const [open, setOpen] = useState(false);

  async function startExam() {
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: number }>(`/api/sets/${slug}/exam`, "POST", {
        minutes,
        negativeMark: negative,
      });
      router.push(`/exams/${id}`);
    } catch (e) {
      const msg = errorText(e);
      if (msg.includes("লগইন") || msg.includes("401")) router.push(`/login?next=/sets/${slug}`);
      else setError(msg);
      setBusy(false);
    }
  }

  return (
    <div className="no-print mt-4 flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn btn-ghost text-sm"
        onClick={async () => {
          await navigator.clipboard.writeText(`${window.location.origin}/sets/${slug}`);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        <Link2 className="size-4" aria-hidden /> {copied ? "কপি হয়েছে!" : "শেয়ার-লিঙ্ক কপি"}
      </button>
      <button type="button" className="btn btn-ghost text-sm" onClick={() => window.print()}>
        <Printer className="size-4" aria-hidden /> প্রিন্ট / PDF
      </button>
      {signedIn ? (
        <button type="button" className="btn btn-primary text-sm" onClick={() => setOpen((v) => !v)}>
          <Timer className="size-4" aria-hidden /> মক-পরীক্ষা
        </button>
      ) : (
        <Link href={`/login?next=/sets/${slug}`} className="btn btn-primary text-sm">
          <Timer className="size-4" aria-hidden /> লগইন করে পরীক্ষা দিন
        </Link>
      )}
      {open && (
        <span className="flex flex-wrap items-center gap-2 rounded-lg border border-omr-line px-3 py-2 text-sm">
          <label className="flex items-center gap-1">
            সময় (মিনিট):
            <input
              type="number"
              min={1}
              max={180}
              value={minutes}
              onChange={(e) => setMinutes(Math.max(1, Math.min(180, Number(e.target.value) || 1)))}
              className="w-16 rounded border border-omr-line px-1.5 py-0.5"
            />
          </label>
          <label className="flex items-center gap-1">
            কাটা:
            <select
              value={negative}
              onChange={(e) => setNegative(Number(e.target.value))}
              className="rounded border border-omr-line px-1 py-0.5"
            >
              <option value={0}>নেই</option>
              <option value={0.25}>০.২৫</option>
              <option value={0.5}>০.৫</option>
            </select>
          </label>
          <button type="button" className="btn btn-primary text-sm" disabled={busy} onClick={startExam}>
            {busy ? "তৈরি হচ্ছে…" : `${bn(count)}-প্রশ্ন শুরু`}
          </button>
        </span>
      )}
      {error && <p role="alert" className="w-full font-medium text-wrong">{error}</p>}
    </div>
  );
}
