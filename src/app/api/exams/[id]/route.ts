import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { exams } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { saveAnswers } from "@/lib/exams";
import { ApiError, handle, parseId, readJson } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const body = await readJson(req);
  await saveAnswers(
    parseId((await ctx.params).id),
    user.id,
    body.answers,
    body.submit === true,
  );
  return Response.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const deleted = await db
    .delete(exams)
    .where(and(eq(exams.id, parseId((await ctx.params).id)), eq(exams.userId, user.id)))
    .returning({ id: exams.id });
  if (deleted.length === 0) throw new ApiError(404, "পরীক্ষাটি খুঁজে পাওয়া যায়নি।");
  return Response.json({ ok: true });
});
