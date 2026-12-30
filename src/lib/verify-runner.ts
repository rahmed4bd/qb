/**
 * সত্যায়ন-রানার: প্রকাশিত, এখনো-অযাচাইকৃত প্রশ্নগুলো ধারাবাহিকভাবে অনলাইনে
 * যাচাই করে question_checks-এ জমা করে; অমিল পেলে অ্যাডমিন-নোটিফিকেশন দেয়।
 * নোটের কোনো লেখা এখানে AI-কে দেওয়া হয় না — শুধু প্রশ্ন/অপশন/উত্তর/ব্যাখ্যা।
 */
import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminNotifications, questions, questionChecks, subjects } from "@/db/schema";
import { verifyQuestion } from "@/lib/verify";

export type BatchSummary = {
  processed: number;
  match: number;
  disagree: number;
  uncertain: number;
  failed: number;
  remaining: number;
  timeCapped: boolean;
};

const PENDING_SQL = sql`not exists (select 1 from question_checks c where c.question_id = ${questions.id})`;

export async function countUnverified(): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(questions)
    .where(and(eq(questions.status, "published"), PENDING_SQL));
  return row?.n ?? 0;
}

/** অমিল-নোটিফিকেশনের অপঠিত সংখ্যা (অ্যাডমিন-ট্যাব-ব্যাজ) */
export async function countUnreadMismatch(): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(adminNotifications)
    .where(and(eq(adminNotifications.kind, "verify_mismatch"), eq(adminNotifications.read, false)));
  return row?.n ?? 0;
}

/** এক ব্যাচ যাচাই; deadline শেষ হলে মাঝপথে থেমে যায় (সার্ভারলেস-সময়সীমার ভেতরে থাকতে) */
export async function runVerifyBatch(limit: number, deadlineMs = 240_000): Promise<BatchSummary> {
  const deadline = Date.now() + deadlineMs;
  const capped = Math.max(1, Math.min(25, Math.floor(limit)));

  const rows = await db
    .select({
      id: questions.id,
      type: questions.type,
      text: questions.text,
      options: questions.options,
      correctIndex: questions.correctIndex,
      answer: questions.answer,
      explanation: questions.explanation,
      subject: subjects.name,
      source: questions.source,
    })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .where(and(eq(questions.status, "published"), PENDING_SQL))
    .orderBy(questions.id)
    .limit(capped);

  const summary: BatchSummary = {
    processed: 0,
    match: 0,
    disagree: 0,
    uncertain: 0,
    failed: 0,
    remaining: 0,
    timeCapped: false,
  };

  for (const row of rows) {
    if (Date.now() >= deadline) {
      summary.timeCapped = true;
      break;
    }
    const outcome = await verifyQuestion({
      id: row.id,
      type: row.type,
      text: row.text,
      options: row.options ?? [],
      correctIndex: row.correctIndex,
      answer: row.answer,
      explanation: row.explanation,
      subject: row.subject,
      source: row.source,
    });
    if (!outcome) {
      summary.failed += 1;
      continue;
    }
    await db.insert(questionChecks).values({
      questionId: row.id,
      verdict: outcome.verdict,
      authenticity: outcome.authenticity,
      authenticityNote: outcome.authenticityNote,
      issues: outcome.issues,
      aiExplanation: outcome.aiExplanation,
      aiAnswer: outcome.aiAnswer,
      reason: outcome.reason,
      sources: outcome.sources,
      provider: outcome.provider,
      model: outcome.model,
      searched: outcome.searched,
      explanationOk: outcome.explanationOk,
    });
    summary.processed += 1;
    summary[outcome.verdict] += 1;

    // সমস্যা-তিনটির যে-কোনো একটি → তৎক্ষণাত অ্যাডমিন-নোটিফিকেশন
    const flags: string[] = [];
    if (outcome.verdict === "disagree") flags.push(`উত্তর-অমিল (AI: ${outcome.aiAnswer.slice(0, 40)})`);
    if (!outcome.explanationOk) flags.push("ব্যাখ্যায় ত্রুটি");
    if (outcome.authenticity === "not_found") flags.push("প্রশ্ন-সত্যতা: পরীক্ষায় এসেছিল বলে প্রমাণ নেই");
    if (flags.length) {
      await db.insert(adminNotifications).values({
        kind: "verify_mismatch",
        title: `প্রশ্ন #${row.id}: ${flags[0]}${flags.length > 1 ? ` +${flags.length - 1}` : ""}`,
        body: [
          `যাচাইকারী: ${outcome.provider} · ${outcome.model}${outcome.searched ? " · সার্চ-গ্রাউন্ডেড" : ""}`,
          ...flags.slice(1),
          outcome.reason.slice(0, 350),
          outcome.authenticityNote ? `সত্যতা-নোট: ${outcome.authenticityNote.slice(0, 150)}` : "",
          outcome.issues.length
            ? `বানান/স্পেস/যতি-সমস্যা ${outcome.issues.length}ট (সংশোধন-প্রস্তাবসহ) — /admin/verify থেকে গ্রহণ করলে প্রশ্নে প্রয়োগ হবে`
            : "",
          outcome.aiExplanation ? "AI-র প্রস্তাবিত ব্যাখ্যা প্রস্তুত — /admin/verify থেকে অ্যাড করা যাবে।" : "",
          outcome.searched ? "" : "(সতর্কতা: সার্চ-সোর্স ছাড়া যাচাই)",
        ]
          .filter(Boolean)
          .join(" · "),
        link: `/questions/${row.id}`,
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 700)); // রেট-লিমিট-বন্ধুত্ব
  }

  summary.remaining = await countUnverified();
  return summary;
}
