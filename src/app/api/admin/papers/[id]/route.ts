import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { papers } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { readPaper } from "@/lib/papers";

type Ctx = { params: Promise<{ id: string }> };

const missing = () => new ApiError(404, "প্রশ্নপত্রটি খুঁজে পাওয়া যায়নি।");

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  const values = readPaper(await readJson(req));
  const [clash] = await db
    .select({ id: papers.id })
    .from(papers)
    .where(and(eq(papers.title, values.title), ne(papers.id, id)));
  if (clash) {
    const message = "এই নামে আগেই একটি প্রশ্নপত্র আছে।";
    throw new ApiError(409, message, { title: message });
  }
  const rows = await db.update(papers).set(values).where(eq(papers.id, id)).returning();
  if (rows.length === 0) throw missing();
  return Response.json({ id });
});

/** শুধু প্রশ্নপত্র মোছে; প্রশ্নগুলো প্রশ্নব্যাংকে থেকে যায় */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  const rows = await db.delete(papers).where(eq(papers.id, id)).returning({ id: papers.id });
  if (rows.length === 0) throw missing();
  return Response.json({ ok: true });
});
