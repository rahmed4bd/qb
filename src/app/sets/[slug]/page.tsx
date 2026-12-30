import { Eye, EyeOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SetActions } from "@/components/set-actions";
import { MathText } from "@/components/math-text";
import { getUser } from "@/lib/auth";
import { bn } from "@/lib/format";
import { getSetBySlug } from "@/lib/sets";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getSetBySlug((await params).slug);
  return { title: found?.set.title ?? "প্রশ্ন-সেট" };
}

/** পাবলিক শেয়ার-পেজ: স্লাগ থাকলে লগইন ছাড়াই প্রশ্ন + উত্তর-টগল + প্রিন্ট/PDF + মক-পরীক্ষা */
export default async function SetPage({ params }: Props) {
  const found = await getSetBySlug((await params).slug);
  if (!found) notFound();
  const { set, questions } = found;
  const user = await getUser();

  return (
    <div className="shell pt-8 print:pt-0">
      <header className="border-b border-omr-line pb-4">
        <p className="text-sm text-slate-500">প্রশ্ন-সেট</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{set.title}</h1>
        {set.description && <p className="mt-1 text-slate-600">{set.description}</p>}
        <p className="mt-1 text-sm text-slate-500">{bn(questions.length)}টি প্রশ্ন</p>
        <SetActions slug={set.slug} count={questions.length} signedIn={Boolean(user)} />
      </header>

      <ol className="mt-6 space-y-6">
        {questions.map((q, i) => (
          <li key={q.id} className="question-block">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex-none font-semibold text-omr">{bn(i + 1)}.</span>
              <div className="min-w-0 flex-1">
                <MathText text={q.text} tex={q.mathTex?.text} />
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {q.options.map((o, oi) => (
                    <div key={oi} className="option-row flex items-start gap-2 rounded-lg border border-omr-line px-3 py-1.5">
                      <span className="flex-none font-medium text-slate-600">{bn(oi + 1)}</span>
                      <MathText text={o} tex={q.mathTex?.options?.[oi]} className="min-w-0" />
                    </div>
                  ))}
                </div>
                <details className="mt-2 text-sm">
                  <summary className="flex w-fit cursor-pointer items-center gap-1.5 font-medium text-omr no-print">
                    <Eye className="size-4" aria-hidden /> উত্তর ও ব্যাখ্যা
                  </summary>
                  <div className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2 print:hidden">
                    <p className="font-medium">উত্তর: {bn((q.correctIndex ?? 0) + 1)}</p>
                    {q.explanation && <MathText text={q.explanation} tex={q.mathTex?.explanation} className="text-slate-700" />}
                  </div>
                </details>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-10 text-center text-sm text-slate-400 print:hidden">
        <EyeOff className="mr-1 inline size-4" aria-hidden />
        উত্তর ডিফল্টে লুকানো — দেখতে চাইলে “উত্তর ও ব্যাখ্যা” খুলুন। প্রিন্টে উত্তর আসে না।
      </p>
      <noscript>প্রিন্ট/PDF: ব্রাউজার-মেনু থেকে প্রিন্ট করুন।</noscript>
      <Link href="/" className="no-print mt-6 block text-center text-sm text-omr">← মূল পাতায়</Link>
    </div>
  );
}

