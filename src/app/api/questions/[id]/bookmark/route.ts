import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookmarks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, parseId } from "@/lib/http";
import { canEdit, getQuestion } from "@/lib/questions";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const id = parseId((await ctx.params).id);
  const question = await getQuestion(id);
  if (!question || (question.status !== "published" && !canEdit(user, question))) {
    throw new ApiError(404, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");
  }
  await db.insert(bookmarks).values({ userId: user.id, questionId: id }).onConflictDoNothing();
  return Response.json({ saved: true });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const id = parseId((await ctx.params).id);
  await db
    .delete(bookmarks)
    .where(and(eq(bookmarks.userId, user.id), eq(bookmarks.questionId, id)));
  return Response.json({ saved: false });
});
