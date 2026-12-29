import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { paperQuestions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

/** প্রশ্নপত্রের ভেতরে একটি প্রশ্ন ওপরে-নিচে নেওয়া বা সরানো */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const paperId = parseId((await ctx.params).id);
  const body = await readJson(req);
  const questionId = Number(body.questionId);
  const action = body.action;
  if (action !== "up" && action !== "down" && action !== "remove") {
    throw new ApiError(400, "কাজটি বোঝা যায়নি।");
  }

  await db.transaction(async (tx) => {
    const links = await tx
      .select()
      .from(paperQuestions)
      .where(eq(paperQuestions.paperId, paperId))
      .orderBy(asc(paperQuestions.position))
      .for("update");
    const link = links.find((l) => l.questionId === questionId);
    if (!link) throw new ApiError(404, "প্রশ্নটি এই প্রশ্নপত্রে নেই।");
    const at = (id: number) =>
      and(eq(paperQuestions.paperId, paperId), eq(paperQuestions.questionId, id));

    if (action === "remove") {
      await tx.delete(paperQuestions).where(at(questionId));
      return;
    }
    // একই অংশের ঠিক আগের বা পরের প্রশ্নের সঙ্গে জায়গা বদল
    const section = links.filter((l) => l.section === link.section);
    const other = section[section.indexOf(link) + (action === "up" ? -1 : 1)];
    if (!other) return;
    await tx.update(paperQuestions).set({ position: other.position }).where(at(questionId));
    await tx.update(paperQuestions).set({ position: link.position }).where(at(other.questionId));
  });
  return Response.json({ ok: true });
});
