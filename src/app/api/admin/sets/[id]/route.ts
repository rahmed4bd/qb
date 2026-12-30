import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { questions, questionSetItems, questionSets } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { inArray } from "drizzle-orm";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  const body = await readJson(req);
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim() || null;
  if (!title) throw new ApiError(422, "সেটের নাম দিন।", { title: "সেটের নাম দিন।" });

  const [set] = await db.select().from(questionSets).where(eq(questionSets.id, id)).limit(1);
  if (!set) throw new ApiError(404, "সেটটি খুঁজে পাওয়া যায়নি।");

  const ids = body.questionIds;
  if (ids !== undefined) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new ApiError(422, "অন্তত একটি প্রশ্ন বাছাই করুন।");
    }
    const questionIds = [...new Set(ids.map((v) => Number(v)))].filter(
      (n) => Number.isInteger(n) && n > 0,
    );
    if (questionIds.length !== ids.length) throw new ApiError(422, "প্রশ্ন-তালিকা ঠিক নেই।");
    const found = await db
      .select({ id: questions.id })
      .from(questions)
      .where(inArray(questions.id, questionIds));
    if (found.length !== questionIds.length) {
      throw new ApiError(422, "কিছু প্রশ্ন খুঁজে পাওয়া যায়নি।");
    }
    await db.transaction(async (tx) => {
      await tx.delete(questionSetItems).where(eq(questionSetItems.setId, id));
      await tx
        .insert(questionSetItems)
        .values(questionIds.map((questionId, i) => ({ setId: id, questionId, position: i })));
    });
  }

  await db
    .update(questionSets)
    .set({ title, description, updatedAt: new Date() })
    .where(eq(questionSets.id, id));
  return Response.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  await db.delete(questionSets).where(eq(questionSets.id, id));
  return Response.json({ ok: true });
});

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  const [set] = await db.select().from(questionSets).where(eq(questionSets.id, id)).limit(1);
  if (!set) throw new ApiError(404, "সেটটি খুঁজে পাওয়া যায়নি।");
  const items = await db
    .select({ questionId: questionSetItems.questionId, position: questionSetItems.position })
    .from(questionSetItems)
    .where(eq(questionSetItems.setId, id))
    .orderBy(asc(questionSetItems.position));
  return Response.json({ set, items });
});
