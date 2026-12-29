import { eq } from "drizzle-orm";
import { db } from "@/db";
import { chapterNotes } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { getNote, sanitizeNoteHtml, saveRevision } from "@/lib/notes";

type Ctx = { params: Promise<{ id: string }> };

const missing = () => new ApiError(404, "নোটটি খুঁজে পাওয়া যায়নি।");

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const admin = await requireAdmin();
  const id = parseId((await ctx.params).id);
  const body = await readJson(req);

  const title = String(body.title ?? "").trim();
  if (!title) throw new ApiError(422, "নোটের শিরোনাম লিখুন।", { title: "শিরোনাম লিখুন।" });
  const content = sanitizeNoteHtml(String(body.content ?? ""));
  if (!content) throw new ApiError(422, "নোটের ভেতরের লেখা খালি।", { content: "লেখা খালি।" });
  const published = body.published !== false;

  const note = await getNote(id);
  if (!note) throw missing();
  await saveRevision(note, admin.id);
  const [row] = await db
    .update(chapterNotes)
    .set({ title, content, published, updatedAt: new Date() })
    .where(eq(chapterNotes.id, id))
    .returning({ id: chapterNotes.id });
  return Response.json({ id });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const id = parseId((await ctx.params).id);
  const [row] = await db
    .delete(chapterNotes)
    .where(eq(chapterNotes.id, id))
    .returning({ id: chapterNotes.id });
  if (!row) throw missing();
  return Response.json({ ok: true });
});
