import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { chapterNotes, noteRevisions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { getNote, saveRevision } from "@/lib/notes";

type Ctx = { params: Promise<{ id: string }> };

/** অ্যাডমিন পুরোনো সংস্করণের লেখা ফিরিয়ে আনেন; বর্তমানটিও ইতিহাসে জমা পড়ে */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const admin = await requireAdmin();
  const noteId = parseId((await ctx.params).id);
  const body = await readJson(req);
  const revisionId = Number(body.revisionId);
  if (!Number.isInteger(revisionId) || revisionId <= 0) {
    throw new ApiError(422, "সংস্করণ শনাক্ত হয়নি।");
  }

  const note = await getNote(noteId);
  if (!note) throw new ApiError(404, "নোটটি খুঁজে পাওয়া যায়নি।");
  const [revision] = await db
    .select()
    .from(noteRevisions)
    .where(and(eq(noteRevisions.id, revisionId), eq(noteRevisions.noteId, noteId)))
    .limit(1);
  if (!revision) throw new ApiError(404, "সংস্করণটি খুঁজে পাওয়া যায়নি।");

  await saveRevision(note, admin.id);
  await db
    .update(chapterNotes)
    .set({ content: revision.content, updatedAt: new Date() })
    .where(eq(chapterNotes.id, noteId));
  return Response.json({ ok: true });
});
