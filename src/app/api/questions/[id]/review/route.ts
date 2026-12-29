import { eq } from "drizzle-orm";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { cleanText } from "@/lib/format";
import { ApiError, handle, parseId, readJson } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  const body = await readJson(req);
  if (body.action !== "publish" && body.action !== "reject") {
    throw new ApiError(400, "সিদ্ধান্তটি বোঝা যায়নি।");
  }
  const publish = body.action === "publish";
  const updated = await db
    .update(questions)
    .set({
      status: publish ? "published" : "rejected",
      reviewNote: publish ? "" : cleanText(body.note).slice(0, 500),
    })
    .where(eq(questions.id, id))
    .returning({ id: questions.id });
  if (updated.length === 0) throw new ApiError(404, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");
  return Response.json({ ok: true });
});
