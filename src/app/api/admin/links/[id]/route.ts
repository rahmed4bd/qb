import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sources } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { syncSource } from "@/lib/importer";

type Ctx = { params: Promise<{ id: string }> };

/** আগে থেকে সংযুক্ত শিট বা ডক থেকে আবার নতুন প্রশ্ন আনা */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const admin = await requireAdmin();
  await readJson(req);
  return Response.json(await syncSource(parseId((await ctx.params).id), admin.id));
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  const rows = await db.delete(sources).where(eq(sources.id, id)).returning({ id: sources.id });
  if (rows.length === 0) throw new ApiError(404, "সংযোগটি খুঁজে পাওয়া যায়নি।");
  return Response.json({ ok: true });
});
