import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adminNotifications, questionChecks, questions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { ApiError, handle, readJson } from "@/lib/http";
import { runVerifyBatch } from "@/lib/verify-runner";
import type { VerifyIssue } from "@/lib/verify";

/** অনুমোদিত PATCH-অ্যাকশন */
const ACTIONS = new Set(["resolve", "accept", "apply_fix", "apply_all_fixes", "set_explanation"]);
const LETTER_INDEX: Record<string, number> = { ক: 0, খ: 1, গ: 2, ঘ: 3 };

type CheckForFix = { id: number; questionId: number; issues: unknown };

/** AI-র দেওয়া 'where' → প্রশ্নের কোন-মাঠ (প্রশ্ন / বিকল্প-ইনডেক্স / ব্যাখ্যা) */
function parseWhere(where: string): { field: "text" | "explanation" | "option"; optionIndex?: number } {
  const optionMatch = where.match(/বিকল্প[^কখগঘ]*(ক|খ|গ|ঘ)/);
  if (optionMatch) return { field: "option", optionIndex: LETTER_INDEX[optionMatch[1]] };
  if (where.includes("ব্যাখ্যা")) return { field: "explanation" };
  return { field: "text" };
}

/** haystack-এ প্রথম original খুঁজে corrected বসানো; না-মিললে null */
function replaceOnce(haystack: string, original: string, corrected: string): string | null {
  const at = haystack.indexOf(original);
  if (at < 0) return null;
  return haystack.slice(0, at) + corrected + haystack.slice(at + original.length);
}

/** চেকের সমস্যা-তালিকা থেকে সংশোধন প্রশ্নে প্রয়োগ; প্রয়োগ-হওয়াগুলো তালিকা থেকে সরে যায় */
async function applyFixes(check: CheckForFix, action: "apply_fix" | "apply_all_fixes", issueIndexRaw: unknown) {
  const issues = Array.isArray(check.issues) ? (check.issues as VerifyIssue[]) : [];
  if (!issues.length) throw new ApiError(409, "এই চেকে সংশোধনযোগ্য সমস্যার তালিকা খালি।");

  let wanted: number[];
  if (action === "apply_fix") {
    const idx = Number(issueIndexRaw);
    if (!Number.isInteger(idx) || idx < 0 || idx >= issues.length) throw new ApiError(422, "সমস্যা-নম্বর ভুল।");
    wanted = [idx];
  } else {
    wanted = issues.map((_, i) => i);
  }

  const [question] = await db
    .select({ text: questions.text, options: questions.options, explanation: questions.explanation })
    .from(questions)
    .where(eq(questions.id, check.questionId));
  if (!question) throw new ApiError(404, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");

  let text = question.text;
  const options = [...(question.options ?? [])];
  let explanation = question.explanation;
  let applied = 0;
  const skipped: string[] = [];
  const remaining: VerifyIssue[] = [];

  issues.forEach((issue, i) => {
    const fixable = Boolean(issue.original && issue.corrected);
    if (!wanted.includes(i) || !fixable) {
      remaining.push(issue);
      if (wanted.includes(i) && !fixable) skipped.push(issue.where);
      return;
    }
    const loc = parseWhere(issue.where);
    let updated: string | null = null;
    if (loc.field === "option") {
      const idx = loc.optionIndex ?? -1;
      if (idx >= 0 && idx < options.length) {
        updated = replaceOnce(options[idx], issue.original!, issue.corrected!);
        if (updated !== null) options[idx] = updated;
      }
    } else if (loc.field === "explanation") {
      updated = replaceOnce(explanation, issue.original!, issue.corrected!);
      if (updated !== null) explanation = updated;
    } else {
      updated = replaceOnce(text, issue.original!, issue.corrected!);
      if (updated !== null) text = updated;
    }
    if (updated === null) {
      skipped.push(issue.where);
      remaining.push(issue);
    } else {
      applied += 1;
    }
  });

  if (applied === 0) {
    throw new ApiError(
      409,
      `কোনো সংশোধন প্রয়োগ করা যায়নি${skipped.length ? ` (${skipped.join(", ")})` : ""} — মূল-লেখা প্রশ্নে আর পাওয়া যায়নি (সম্ভবত আগেই সংশোধিত)।`,
    );
  }

  const sets: { updatedAt: Date; text?: string; options?: string[]; explanation?: string } = { updatedAt: new Date() };
  if (text !== question.text) sets.text = text;
  if (JSON.stringify(options) !== JSON.stringify(question.options ?? [])) sets.options = options;
  if (explanation !== question.explanation) sets.explanation = explanation;
  await db.update(questions).set(sets).where(eq(questions.id, check.questionId));
  // প্রয়োগ-হওয়া সমস্যাগুলো চেকের তালিকা থেকে সরিয়ে দেওয়া; সব-শেষ হলে চেকও সম্পন্ন
  const completed = remaining.length === 0;
  await db
    .update(questionChecks)
    .set(completed ? { issues: remaining, resolved: true } : { issues: remaining })
    .where(eq(questionChecks.id, check.id));
  if (completed) {
    // সম্পূর্ণ-সংশোধিত → সংশ্লিষ্ট নোটিফিকেশনও পড়া-হিসেবে চিহ্নিত
    await db
      .update(adminNotifications)
      .set({ read: true })
      .where(eq(adminNotifications.link, `/questions/${check.questionId}`));
  }
  return { applied, skipped: skipped.length, completed };
}

/**
 * অ্যাডমিন-সত্যায়ন: POST = এক ব্যাচ অনলাইন-যাচাই চালানো,
 * PATCH = অমিল-চেক 'resolved' / AI-ব্যাখ্যা 'accept' / ছোট-ভুল-সংশোধন 'apply_fix'|'apply_all_fixes'।
 */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = (await req.json().catch(() => ({}))) as { limit?: unknown };
  const limit = Math.max(1, Math.min(25, Number(body.limit) || 20));
  const summary = await runVerifyBatch(limit);
  return Response.json(summary);
});

export const PATCH = handle(async (req: Request) => {
  await requireAdmin();
  const body = (await req.json().catch(() => ({}))) as {
    checkId?: unknown;
    action?: unknown;
    issueIndex?: unknown;
    explanation?: unknown;
    sourceUrl?: unknown;
  };
  const checkId = Number(body.checkId);
  if (!Number.isInteger(checkId) || checkId <= 0) throw new ApiError(422, "চেক-আইডি ভুল।");
  const action = typeof body.action === "string" ? body.action : "resolve";
  if (!ACTIONS.has(action)) throw new ApiError(422, "অজানা অ্যাকশন।");

  const [check] = await db
    .select({
      id: questionChecks.id,
      questionId: questionChecks.questionId,
      aiExplanation: questionChecks.aiExplanation,
      sources: questionChecks.sources,
      issues: questionChecks.issues,
      provider: questionChecks.provider,
      model: questionChecks.model,
      createdAt: questionChecks.createdAt,
    })
    .from(questionChecks)
    .where(eq(questionChecks.id, checkId));
  if (!check) throw new ApiError(404, "চেকটি খুঁজে পাওয়া যায়নি।");

  // AI-র প্রস্তাবিত ছোট-ভুল সংশোধন (বানান/স্পেস/যতি) প্রশ্নে প্রয়োগ
  if (action === "apply_fix" || action === "apply_all_fixes") {
    const result = await applyFixes(
      { id: check.id, questionId: check.questionId, issues: check.issues },
      action,
      body.issueIndex,
    );
    return Response.json({ ok: true, action, ...result });
  }

  // অ্যাডমিন গুগল-সার্চ থেকে পাওয়া ব্যাখ্যা হুবহু প্রশ্নে বসালেন — পুরনো ব্যাখ্যা বদলে যায়
  if (action === "set_explanation") {
    const pasted = String(body.explanation ?? "").trim();
    if (pasted.length < 10) throw new ApiError(422, "ব্যাখ্যা খুব ছোট বা খালি।");
    const sourceUrl = String(body.sourceUrl ?? "").trim().slice(0, 500);
    const finalText = /^https?:\/\//i.test(sourceUrl) ? `${pasted}\n\nসূত্র: ${sourceUrl}` : pasted;
    await db
      .update(questions)
      .set({ explanation: finalText, updatedAt: new Date() })
      .where(eq(questions.id, check.questionId));
    // সংশোধনযোগ্য ছোট-সমস্যা বাকি না-থাকলে চেকও সম্পন্ন; নোটিফিকেশন পড়া-হিসেবে চিহ্নিত
    const issues = Array.isArray(check.issues) ? (check.issues as VerifyIssue[]) : [];
    const fixableLeft = issues.some((issue) => issue.original && issue.corrected);
    if (!fixableLeft) {
      await db.update(questionChecks).set({ resolved: true }).where(eq(questionChecks.id, checkId));
    }
    await db
      .update(adminNotifications)
      .set({ read: true })
      .where(eq(adminNotifications.link, `/questions/${check.questionId}`));
    return Response.json({ ok: true, action, resolved: !fixableLeft });
  }

  if (action === "accept") {
    // অ্যাডমিন AI-র সোর্স-সহ ব্যাখ্যা পছন্দ করেছেন → প্রশ্নে অ্যাড (সূত্র + যাচাইকারী-মডেল ও তারিখ সহ)
    const sources = Array.isArray(check.sources) ? (check.sources as string[]) : [];
    const tail = [
      sources.length ? `সূত্র: ${sources.join(" · ")}` : "",
      check.model
        ? `AI-যাচাই: ${[check.provider, check.model, formatDate(check.createdAt)].filter(Boolean).join(" · ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    const explanation = tail ? `${check.aiExplanation}\n\n${tail}` : check.aiExplanation;
    if (!explanation.trim()) throw new ApiError(422, "এই চেকে AI-ব্যাখ্যা নেই।");
    await db
      .update(questions)
      .set({ explanation, updatedAt: new Date() })
      .where(eq(questions.id, check.questionId));
  }

  await db.update(questionChecks).set({ resolved: true }).where(eq(questionChecks.id, checkId));
  // একই প্রশ্নের সংশ্লিষ্ট নোটিফিকেশন পড়া-হিসেবে চিহ্নিত
  await db
    .update(adminNotifications)
    .set({ read: true })
    .where(eq(adminNotifications.link, `/questions/${check.questionId}`));
  return Response.json({ ok: true, action });
});

/** নোটিফিকেশন পড়া-হিসেবে চিহ্নিত (সব) */
export const PUT = handle(async () => {
  await requireAdmin();
  await db.update(adminNotifications).set({ read: true }).where(eq(adminNotifications.read, false));
  return Response.json({ ok: true });
});

/** ছোট-সারসংক্ষেপ (অ্যাডমিন-ড্যাশে ব্যবহারের জন্য) */
export const GET = handle(async () => {
  await requireAdmin();
  const byVerdict = await db
    .select({ verdict: questionChecks.verdict, n: count() })
    .from(questionChecks)
    .groupBy(questionChecks.verdict);
  const recent = await db
    .select({ id: questionChecks.id, verdict: questionChecks.verdict, createdAt: questionChecks.createdAt })
    .from(questionChecks)
    .orderBy(desc(questionChecks.createdAt))
    .limit(5);
  return Response.json({ byVerdict, recent });
});
