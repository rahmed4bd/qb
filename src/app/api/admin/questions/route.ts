import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { cleanText } from "@/lib/format";
import { ApiError, handle, readJson } from "@/lib/http";
import { addToPaper, cleanSection } from "@/lib/papers";
import { knownIds } from "@/lib/questions";
import { resolveTopic } from "@/lib/taxonomy";

const MAX_IDS = 200;

/** বাছাই করা অনেকগুলো প্রশ্নে একসঙ্গে কাজ: ক্যাটাগরি বা পরীক্ষায় যুক্ত করা, প্রকাশ, মোছা */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = await readJson(req);
  const ids = (Array.isArray(body.ids) ? body.ids : [])
    .filter((id): id is number => Number.isInteger(id) && id > 0)
    .slice(0, MAX_IDS);
  if (ids.length === 0) throw new ApiError(422, "আগে প্রশ্ন বাছাই করুন।");
  const chosen = inArray(questions.id, ids);

  if (body.action === "delete") {
    const rows = await db.delete(questions).where(chosen).returning({ id: questions.id });
    return Response.json({ count: rows.length });
  }

  if (body.action === "publish") {
    const rows = await db
      .update(questions)
      .set({ status: "published", reviewNote: "" })
      .where(chosen)
      .returning({ id: questions.id });
    return Response.json({ count: rows.length });
  }

  if (body.action === "attach") {
    const known = await knownIds();
    const subjectId = Number(body.subjectId) || 0;
    const categoryId = Number(body.categoryId) || 0;
    const paperId = Number(body.paperId) || 0;
    if (!subjectId && !categoryId && !paperId) {
      throw new ApiError(422, "কোথায় যুক্ত করবেন, প্রশ্নপত্র, ক্যাটাগরি বা পরীক্ষা বেছে নিন।");
    }
    if ((subjectId && !known.subjectIds.has(subjectId)) || (categoryId && !known.categoryIds.has(categoryId))) {
      throw new ApiError(422, "এই ক্যাটাগরি বা পরীক্ষাটি আর নেই। পাতাটি আবার খুলুন।");
    }
    const rows = await db.transaction(async (tx) => {
      const place = subjectId
        ? {
            subjectId,
            topicId: await resolveTopic(
              tx,
              subjectId,
              cleanText(body.topic),
              cleanText(body.subTopic),
              true,
            ),
          }
        : {};
      const updated = await tx
        .update(questions)
        .set({ ...place, ...(categoryId ? { categoryId } : {}), updatedAt: new Date() })
        .where(chosen)
        .returning({ id: questions.id });
      // বাছাইয়ের ক্রমেই প্রশ্নপত্রে বসে
      const found = new Set(updated.map((r) => r.id));
      if (paperId) {
        await addToPaper(tx, paperId, cleanSection(body.section), ids.filter((id) => found.has(id)));
      }
      return updated;
    });
    return Response.json({ count: rows.length });
  }

  throw new ApiError(400, "কাজটি বোঝা যায়নি।");
});
