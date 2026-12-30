import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { AlertTriangle, CircleCheck, CircleQuestionMark, Clock3 } from "lucide-react";
import { db } from "@/db";
import { questions, questionChecks } from "@/db/schema";
import { pageAdmin } from "@/lib/auth";
import { bn, formatDate } from "@/lib/format";
import { countUnverified, countUnreadMismatch } from "@/lib/verify-runner";
import { VerifyAcceptButton, VerifyResolveButton, VerifyRunButton } from "@/components/verify-controls";

export const metadata = { title: "AI সত্যায়ন — অ্যাডমিন" };

const VERDICT_LABEL = { match: "মিলেছে", disagree: "অমিল", uncertain: "অনিশ্চিত" } as const;

export default async function VerifyPage() {
  await pageAdmin("/admin/verify");

  const [publishedRow] = await db
    .select({ n: count() })
    .from(questions)
    .where(eq(questions.status, "published"));
  const byVerdict = await db
    .select({ verdict: questionChecks.verdict, n: count() })
    .from(questionChecks)
    .groupBy(questionChecks.verdict);
  const unverified = await countUnverified();
  const unread = await countUnreadMismatch();

  const totals = { match: 0, disagree: 0, uncertain: 0 } as Record<string, number>;
  for (const row of byVerdict) totals[row.verdict] = row.n;

  const mismatches = await db
    .select({
      id: questionChecks.id,
      questionId: questionChecks.questionId,
      aiAnswer: questionChecks.aiAnswer,
      reason: questionChecks.reason,
      sources: questionChecks.sources,
      provider: questionChecks.provider,
      searched: questionChecks.searched,
      resolved: questionChecks.resolved,
      createdAt: questionChecks.createdAt,
      authenticity: questionChecks.authenticity,
      authenticityNote: questionChecks.authenticityNote,
      issues: questionChecks.issues,
      aiExplanation: questionChecks.aiExplanation,
      explanationOk: questionChecks.explanationOk,
      text: questions.text,
    })
    .from(questionChecks)
    .innerJoin(questions, eq(questions.id, questionChecks.questionId))
    .where(eq(questionChecks.verdict, "disagree"))
    .orderBy(desc(questionChecks.createdAt))
    .limit(40);

  const checked = totals.match + totals.disagree + totals.uncertain;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-xl font-bold">AI সত্যায়ন — অনলাইন উত্তর-যাচাই</h2>
        <p className="mb-4 max-w-3xl text-sm text-muted">
          প্রতিটি প্রশ্নের চিহ্নিত উত্তর ও ব্যাখ্যা AI নিজে অনলাইনে নির্ভরযোগ্য সোর্স থেকে স্বতন্ত্রভাবে যাচাই করে।
          অমিল পেলে এখানে নোটিফিকেশন আসে। দৈনিক ক্রন স্বয়ংক্রিয়ভাবে ব্যাচ-ব্যাচ করে চালায়; চাইলে নিচের বাটনে
          হাতেও চালানো যায়। AI কোনো নোট পড়ে না — কেবল প্রশ্ন, অপশন, উত্তর ও ব্যাখ্যা।
        </p>
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat icon={<CircleCheck className="size-5" aria-hidden />} label="মিলেছে" value={bn(totals.match)} tone="ok" />
          <Stat icon={<AlertTriangle className="size-5" aria-hidden />} label="অমিল" value={bn(totals.disagree)} tone="bad" />
          <Stat icon={<CircleQuestionMark className="size-5" aria-hidden />} label="অনিশ্চিত" value={bn(totals.uncertain)} tone="meh" />
          <Stat icon={<Clock3 className="size-5" aria-hidden />} label="বাকি" value={bn(unverified)} tone="meh" />
        </div>
        <p className="mt-2 text-sm text-muted">
          মোট প্রকাশিত {bn(publishedRow?.n ?? 0)} — যাচাই সম্পন্ন {bn(checked)}ট
          {unread > 0 && (
            <>
              {" · "}
              <strong className="text-red-600">{bn(unread)}টি অপঠিত অমিল-নোটিফিকেশন</strong>
            </>
          )}
        </p>
        <div className="mt-4">
          <VerifyRunButton disabled={unverified === 0} />
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-lg font-semibold">
          অমিল-তালিকা{" "}
          <span className="text-sm font-normal text-muted">(AI-র দেখা উত্তর বনাম চিহ্নিত উত্তর)</span>
        </h3>
        {!mismatches.length && (
          <p className="rounded-md border border-omr-line bg-omr-tint px-4 py-6 text-center text-sm">
            এখনো কোনো অমিল ধরা পড়েনি।
          </p>
        )}
        <ul className="flex flex-col gap-3">
          {mismatches.map((m) => (
            <li key={m.id} className={`rounded-md border px-4 py-3 ${m.resolved ? "border-omr-line bg-omr-tint" : "border-red-300 bg-red-50"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  <Link href={`/questions/${m.questionId}`} className="link font-semibold">
                    প্রশ্ন #{bn(m.questionId)}
                  </Link>{" "}
                  <span className="text-muted">
                    · {VERDICT_LABEL.disagree} · {m.provider}
                    {m.searched ? " · সার্চ-গ্রাউন্ডেড" : " · সার্চ-ছাড়া"}
                    {m.resolved && " · দেখা হয়েছে"} · {formatDate(m.createdAt)}
                  </span>
                </p>
                <div className="flex gap-2">
                  {m.aiExplanation && !m.resolved && <VerifyAcceptButton checkId={m.id} />}
                  {!m.resolved && <VerifyResolveButton checkId={m.id} />}
                </div>
              </div>
              <p className="mt-1.5 line-clamp-2 text-sm">{m.text}</p>
              <p className="mt-1 text-sm font-medium text-red-700">AI-র উত্তর: {m.aiAnswer || "—"}</p>
              {!m.explanationOk && <p className="mt-1 text-sm text-red-700">⚠ ব্যাখ্যায় ত্রুটি ধরা পড়েছে।</p>}
              {m.authenticity === "not_found" && (
                <p className="mt-1 text-sm text-red-700">
                  ⚠ প্রশ্ন-সত্যতা: পরীক্ষায় এসেছিল বলে প্রমাণ পাওয়া যায়নি।
                  {m.authenticityNote && ` ${m.authenticityNote}`}
                </p>
              )}
              {m.authenticity === "appeared" && m.authenticityNote && (
                <p className="mt-1 text-sm text-green-700">✓ সত্যতা-প্রমাণিত: {m.authenticityNote}</p>
              )}
              {Array.isArray(m.issues) && (m.issues as { where: string; issue: string }[]).length > 0 && (
                <ul className="mt-1 list-inside list-disc text-sm text-amber-700">
                  {(m.issues as { where: string; issue: string }[]).map((issue, i) => (
                    <li key={i}>
                      <strong>{issue.where}:</strong> {issue.issue}
                    </li>
                  ))}
                </ul>
              )}
              {m.reason && <p className="mt-1 text-sm text-muted">{m.reason}</p>}
              {m.aiExplanation && !m.resolved && (
                <div className="mt-2 rounded-md border border-omr-line bg-white px-3 py-2">
                  <p className="text-xs font-semibold text-muted">AI-র প্রস্তাবিত ব্যাখ্যা (সোর্স-সহ):</p>
                  <p className="mt-1 whitespace-pre-line text-sm">{m.aiExplanation}</p>
                </div>
              )}
              {Array.isArray(m.sources) && m.sources.length > 0 && (
                <p className="mt-1 text-xs text-muted">
                  সোর্স:{" "}
                  {(m.sources as string[]).map((uri, i) => (
                    <span key={i}>
                      {i > 0 && " · "}
                      <a href={uri} target="_blank" rel="noreferrer" className="link break-all">
                        {uri}
                      </a>
                    </span>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "ok" | "bad" | "meh";
}) {
  const color = tone === "ok" ? "text-green-700" : tone === "bad" ? "text-red-600" : "text-muted";
  return (
    <div className="rounded-md border border-omr-line bg-white px-4 py-3">
      <p className={`flex items-center gap-1.5 text-sm ${color}`}>
        {icon}
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
