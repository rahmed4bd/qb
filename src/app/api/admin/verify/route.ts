import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adminNotifications, questions, questionChecks } from "@/db/schema";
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
  const body = (await req.json().catch(() => ({}))) as { checkId?: unknown; read?: unknown };
  const checkId = Number(body.checkId);
  if (!Number.isInteger(checkId) || checkId <= 0) throw new ApiError(422, "চেক-আইডি ভুল।");
  const [check] = await db
    .update(questionChecks)
    .set({ resolved: true })
    .where(eq(questionChecks.id, checkId))
    .returning({ id: questionChecks.id, questionId: questionChecks.questionId });
  if (!check) throw new ApiError(404, "চেকটি খুঁজে পাওয়া যায়নি।");
  // একই প্রশ্নের সংশ্লিষ্ট নোটিফিকেশন পড়া-হিসেবে চিহ্নিত
  await db
    .update(adminNotifications)
    .set({ read: true })
    .where(eq(adminNotifications.link, `/questions/${check.questionId}`));
  return Response.json({ ok: true });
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
