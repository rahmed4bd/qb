import Link from "next/link";
import { and, count, desc, eq, ne, or, sql } from "drizzle-orm";
import { AlertTriangle, CircleCheck, CircleQuestionMark, Clock3 } from "lucide-react";
import { db } from "@/db";
import { questions, questionChecks } from "@/db/schema";
import { pageAdmin } from "@/lib/auth";
import { MathText } from "@/components/math-text";
import { bn, formatDate } from "@/lib/format";
import { countUnverified, countUnreadMismatch } from "@/lib/verify-runner";
import type { VerifyIssue } from "@/lib/verify";
import {
  GoogleSearchButton,
  SetExplanationButton,
  VerifyAcceptButton,
  VerifyAllFixesButton,
  VerifyFixButton,
  VerifyResolveButton,
  VerifyRunButton,
} from "@/components/verify-controls";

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
      verdict: questionChecks.verdict,
      aiAnswer: questionChecks.aiAnswer,
      reason: questionChecks.reason,
      sources: questionChecks.sources,
      provider: questionChecks.provider,
      model: questionChecks.model,
      searched: questionChecks.searched,
      resolved: questionChecks.resolved,
      createdAt: questionChecks.createdAt,
      authenticity: questionChecks.authenticity,
      authenticityNote: questionChecks.authenticityNote,
      issues: questionChecks.issues,
      aiExplanation: questionChecks.aiExplanation,
      explanationOk: questionChecks.explanationOk,
      options: questions.options,
      source: questions.source,
      text: questions.text,
    })
    .from(questionChecks)
    .innerJoin(questions, eq(questions.id, questionChecks.questionId))
    .where(
      and(
        or(
          eq(questionChecks.verdict, "disagree"),
          eq(questionChecks.explanationOk, false),
          eq(questionChecks.authenticity, "not_found"),
        ),
        eq(questionChecks.resolved, false),
      ),
    )
    .orderBy(desc(questionChecks.createdAt))
    .limit(40);

  // অমিল নয় কিন্তু বানান/স্পেস/যতি-সংশোধনের অপেক্ষায় আছে এমন চেক
  const pendingFixes = await db
    .select({
      id: questionChecks.id,
      questionId: questionChecks.questionId,
      verdict: questionChecks.verdict,
      aiAnswer: questionChecks.aiAnswer,
      reason: questionChecks.reason,
      sources: questionChecks.sources,
      provider: questionChecks.provider,
      model: questionChecks.model,
      searched: questionChecks.searched,
      resolved: questionChecks.resolved,
      createdAt: questionChecks.createdAt,
      issues: questionChecks.issues,
      aiExplanation: questionChecks.aiExplanation,
      options: questions.options,
      source: questions.source,
      text: questions.text,
    })
    .from(questionChecks)
    .innerJoin(questions, eq(questions.id, questionChecks.questionId))
    .where(
      and(
        ne(questionChecks.verdict, "disagree"),
        eq(questionChecks.resolved, false),
        sql`jsonb_array_length(${questionChecks.issues}) > 0`,
      ),
    )
    .orderBy(desc(questionChecks.createdAt))
    .limit(40);

  const checked = totals.match + totals.disagree + totals.uncertain;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-xl font-bold">AI সত্যায়ন — অনলাইন উত্তর-যাচাই</h2>
        <p className="mb-4 max-w-3xl text-sm text-muted">
          প্রতিটি প্রশ্নের চিহ্নিত উত্তর ও ব্যাখ্যা AI নিজে অনলাইনে নির্ভরযোগ্য সোর্স থেকে স্বতন্ত্রভাবে যাচাই করে;
          প্রতিটি কার্ডে যাচাইকারী মডেল ও তারিখ লেখা থাকে। যাচাইয়ে বানান, স্পেস ও যতি চিহ্নের ভুলও ধরা হয় —
          প্রতিটি ভুলের পাশে "সংশোধন গ্রহণ করুন" বাটন; ক্লিক করলেই প্রশ্নে সংশোধন প্রয়োগ হয়। অমিল পেলে
          এখানে নোটিফিকেশন আসে। দৈনিক ক্রন স্বয়ংক্রিয়ভাবে ব্যাচ-ব্যাচ করে চালায়; চাইলে নিচের বাটনে হাতেও
          চালানো যায়। "দেখা হয়েছে" চিহ্নিত বা সংশোধন-গ্রহণ-সম্পন্ন আইটেম তালিকা থেকে সরে যায়।
          AI কোনো নোট পড়ে না — কেবল প্রশ্ন, অপশন, উত্তর ও ব্যাখ্যা।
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
          অমিল ও সমস্যা-তালিকা{" "}
          <span className="text-sm font-normal text-muted">(উত্তর-অমিল · ব্যাখ্যা-ত্রুটি · সত্যতা-সন্দেহ — দেখা-হয়েছে-চিহ্নিত এখানে আসে না)</span>
        </h3>
        {!mismatches.length && (
          <p className="rounded-md border border-omr-line bg-omr-tint px-4 py-6 text-center text-sm">
            এখনো কোনো অমিল বা সমস্যা ধরা পড়েনি।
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
                    · {VERDICT_LABEL[m.verdict as keyof typeof VERDICT_LABEL] ?? m.verdict} · {m.provider}
                    {m.model && ` · ${m.model}`}
                    {m.searched ? " · সার্চ-গ্রাউন্ডেড" : " · সার্চ-ছাড়া"}
                    · {formatDate(m.createdAt)}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <GoogleSearchButton text={m.text} options={m.options ?? []} source={m.source} />
                  {!m.resolved && <SetExplanationButton checkId={m.id} />}
                  {m.aiExplanation && !m.resolved && <VerifyAcceptButton checkId={m.id} />}
                  {!m.resolved && <VerifyResolveButton checkId={m.id} />}
                </div>
              </div>
              <p className="mt-1.5 line-clamp-2 text-sm"><MathText text={m.text} /></p>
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
              <IssueList checkId={m.id} issues={m.issues} />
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

      <section>
        <h3 className="mb-3 text-lg font-semibold">
          ছোট-ভুল সংশোধন{" "}
          <span className="text-sm font-normal text-muted">(বানান/স্পেস/যতি — গ্রহণ করলে সরাসরি প্রশ্নে প্রয়োগ হয়)</span>
        </h3>
        {!pendingFixes.length && (
          <p className="rounded-md border border-omr-line bg-omr-tint px-4 py-6 text-center text-sm">
            এখনো কোনো সংশোধনযোগ্য ছোট-ভুল ধরা পড়েনি।
          </p>
        )}
        <ul className="flex flex-col gap-3">
          {pendingFixes.map((m) => (
            <li
              key={m.id}
              className={`rounded-md border px-4 py-3 ${m.resolved ? "border-omr-line bg-omr-tint" : "border-amber-300 bg-amber-50/60"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  <Link href={`/questions/${m.questionId}`} className="link font-semibold">
                    প্রশ্ন #{bn(m.questionId)}
                  </Link>{" "}
                  <span className="text-muted">
                    · {VERDICT_LABEL[m.verdict as keyof typeof VERDICT_LABEL] ?? m.verdict} · {m.provider}
                    {m.model && ` · ${m.model}`}
                    {m.searched ? " · সার্চ-গ্রাউন্ডেড" : " · সার্চ-ছাড়া"}
                    {m.resolved && " · দেখা হয়েছে"} · {formatDate(m.createdAt)}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <GoogleSearchButton text={m.text} options={m.options ?? []} source={m.source} />
                  {m.aiExplanation && !m.resolved && <VerifyAcceptButton checkId={m.id} />}
                  {!m.resolved && <VerifyResolveButton checkId={m.id} />}
                </div>
              </div>
              <p className="mt-1.5 line-clamp-2 text-sm"><MathText text={m.text} /></p>
              <IssueList checkId={m.id} issues={m.issues} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** এক চেকের বানান/স্পেস/যতি-সমস্যার তালিকা — সংশোধনযোগ্য ভুলে ভুল→সঠিক প্রিভিউ + গ্রহণ-বাটন */
function IssueList({ checkId, issues }: { checkId: number; issues: unknown }) {
  const list = Array.isArray(issues) ? (issues as VerifyIssue[]) : [];
  if (!list.length) return null;
  const fixable = list.filter((issue) => issue.original && issue.corrected).length;
  return (
    <div className="mt-2">
      <p className="text-xs font-semibold text-amber-700">বানান/স্পেস/যতি-সমস্যা ({bn(list.length)}ট):</p>
      <ul className="mt-1 flex flex-col gap-1.5">
        {list.map((issue, i) => (
          <li key={i} className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900">
            <p>
              <strong>{issue.where}:</strong> {issue.issue}
            </p>
            {issue.original && issue.corrected && (
              <p className="mt-0.5 text-xs">
                <span className="text-red-700 line-through decoration-red-400">{issue.original}</span>
                {" → "}
                <span className="font-semibold text-green-800">{issue.corrected}</span>
              </p>
            )}
            {issue.original && issue.corrected && (
              <div className="mt-1">
                <VerifyFixButton checkId={checkId} issueIndex={i} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {fixable >= 2 && (
        <div className="mt-1.5">
          <VerifyAllFixesButton checkId={checkId} />
        </div>
      )}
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
