import { eq } from "drizzle-orm";
import { db } from "@/db";
import { chapterNotes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { getNote, sanitizeNoteHtml, saveRevision } from "@/lib/notes";
import { replaceSectionBody } from "@/lib/note-view";

type Ctx = { params: Promise<{ id: string }> };

/**
 * উইকিপিডিয়া-ধাঁচে এক সেকশনের শরীর বদলানো। লগইন করা যে-কোনো ব্যবহারকারী
 * করতে পারেন; আগের সংস্করণ ইতিহাসে জমা হয়ে যায়।
 */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const id = parseId((await ctx.params).id);
  const note = await getNote(id);
  if (!note || (!note.published && user.role !== "admin")) {
    throw new ApiError(404, "নোটটি খুঁজে পাওয়া যায়নি।");
  }

  const body = await readJson(req);
  const anchor = String(body.anchor ?? "");
  if (!/^s\d{1,3}$/.test(anchor)) throw new ApiError(422, "সেকশন শনাক্ত হয়নি।");

  const raw = String(body.content ?? "");
  if (!raw.trim()) throw new ApiError(422, "সেকশনের লেখা খালি।", { content: "লেখা খালি।" });
  if (raw.length > 200_000) throw new ApiError(422, "এই অংশটি খুব বড় হয়ে গেছে।");
  const cleanBody = sanitizeNoteHtml(raw);

  const updated = replaceSectionBody(note.content, anchor, cleanBody);
  if (updated === null) throw new ApiError(404, "এই সেকশনটি নোটে পাওয়া যায়নি।");

  await saveRevision(note, user.id);
  const [row] = await db
    .update(chapterNotes)
    .set({ content: updated, updatedAt: new Date() })
    .where(eq(chapterNotes.id, id))
    .returning({ id: chapterNotes.id });
  if (!row) throw new ApiError(404, "নোটটি খুঁজে পাওয়া যায়নি।");
  return Response.json({ id: row.id });
});
