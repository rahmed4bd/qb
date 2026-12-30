import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adminNotifications, questionChecks, questions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { runVerifyBatch } from "@/lib/verify-runner";

/**
 * অ্যাডমিন-সত্যায়ন: POST = এক ব্যাচ অনলাইন-যাচাই চালানো, PATCH = অমিল-চেক 'resolved' করা।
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
  const body = (await req.json().catch(() => ({}))) as { checkId?: unknown; action?: unknown };
  const checkId = Number(body.checkId);
  if (!Number.isInteger(checkId) || checkId <= 0) throw new ApiError(422, "চেক-আইডি ভুল।");
  const action = body.action === "accept" ? "accept" : "resolve";

  const [check] = await db
    .select({
      id: questionChecks.id,
      questionId: questionChecks.questionId,
      aiExplanation: questionChecks.aiExplanation,
      sources: questionChecks.sources,
    })
    .from(questionChecks)
    .where(eq(questionChecks.id, checkId));
  if (!check) throw new ApiError(404, "চেকটি খুঁজে পাওয়া যায়নি।");

  if (action === "accept") {
    // অ্যাডমিন AI-র সোর্স-সহ ব্যাখ্যা পছন্দ করেছেন → প্রশ্নে অ্যাড (সূত্র-তালিকা সহ)
    const sources = Array.isArray(check.sources) ? (check.sources as string[]) : [];
    const explanation = sources.length
      ? `${check.aiExplanation}\n\nসূত্র: ${sources.join(" · ")}`
      : check.aiExplanation;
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
