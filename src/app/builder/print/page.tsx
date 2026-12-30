import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { MathText } from "@/components/math-text";
import { LETTERS, bn } from "@/lib/format";
import { questionsByIds, type QuestionView } from "@/lib/questions";

/** নির্মিত প্রশ্নপত্র: প্রিন্ট-প্রিভিউ + OMR শিট + উত্তরমালা (উত্তরমালা প্রিন্টে বাদ) */
export const viewport: Viewport = { width: 1280 };
export const metadata: Metadata = { title: "প্রশ্নপত্র প্রিভিউ" };
export const dynamic = "force-dynamic";

const MAX = 200;

export default async function BuilderPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const raw = (await searchParams).ids ?? "";
  const ids = raw
    .split(",")
    .filter((x) => /^\d{1,6}$/.test(x))
    .map(Number)
    .slice(0, MAX);

  const map: Map<number, QuestionView> = ids.length ? await questionsByIds(ids) : new Map();
  const rows = ids.map((id) => map.get(id)).filter((q) => q !== undefined);
  const answers = rows.map((q) => (q.type === "mcq" ? LETTERS[q.correctIndex ?? 0] : "লিখিত"));

  if (rows.length === 0) {
    return (
      <div className="shell pt-10 text-center">
        <p className="mb-4 text-lg">প্রশ্ন নির্বাচন করা হয়নি।</p>
        <Link href="/builder" className="btn btn-line btn-sm">
          নির্মাতায় ফিরুন
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-6">
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <Link href="/builder" className="link text-sm">
          ← নির্মাতায় ফিরুন
        </Link>
        <PrintButton />
        <span className="text-sm text-muted">মোট {bn(rows.length)}টি প্রশ্ন • প্রিন্টে উত্তরমালা আসবে না</span>
      </div>

      <article className="print-sheet rounded-lg border border-omr-line bg-white p-6 shadow-sm sm:p-10">
        <header className="mb-6 border-b border-omr-line pb-4 text-center">
          <h1 className="text-2xl font-bold">অনুশীলন প্রশ্নপত্র</h1>
          <p className="mt-1 text-sm text-muted">
            বিষয়-মিশ্র • প্রশ্নসংখ্যা: {bn(rows.length)} • সময়: {bn(Math.ceil(rows.length / 2))} মিনিট
          </p>
        </header>

        <ol className="space-y-5">
          {rows.map((q, i) => (
            <li key={q.id} className="leading-relaxed">
              <p className="whitespace-pre-line font-serif font-semibold text-lg">
                {bn(i + 1)}. <MathText text={q.text} />
              </p>
              {q.type === "mcq" ? (
                <ul className="mt-1.5 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                  {q.options.map((option, j) => (
                    <li key={j} className="font-serif text-base">
                      {LETTERS[j]}) <MathText text={option} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 font-serif text-base text-muted">উত্তর: {q.answer}</p>
              )}
            </li>
          ))}
        </ol>

        {/* OMR-শিট */}
        <section className="mt-10 border-t border-omr-line pt-6">
          <h2 className="mb-3 text-lg font-bold">OMR উত্তরপত্র</h2>
          <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:grid-cols-3">
            {rows.map((_, i) => (
              <p key={i} className="flex items-center gap-2 font-serif">
                <span className="w-8 tabular-nums">{bn(i + 1)}.</span>
                {LETTERS.slice(0, 4).map((letter) => (
                  <span key={letter} className="inline-flex size-5 items-center justify-center rounded-full border border-ink">
                    {letter}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </section>

        {/* উত্তরমালা — শুধু পর্দায় */}
        <section className="no-print mt-8 border-t border-omr-line pt-6">
          <h2 className="mb-2 text-lg font-bold text-omr">উত্তরমালা (প্রিন্টে আসবে না)</h2>
          <p className="font-serif text-base leading-loose">
            {answers.map((answer, i) => (
              <span key={i} className="mr-3">
                {bn(i + 1)}-{answer}
              </span>
            ))}
          </p>
        </section>
      </article>
    </div>
  );
}
