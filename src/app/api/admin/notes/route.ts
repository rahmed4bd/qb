import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { subjects, topics } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { getNoteFor, sanitizeNoteHtml, saveRevision } from "@/lib/notes";
import { chapterNotes } from "@/db/schema";

const MAX_CONTENT = 4_000_000;

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = await readJson(req);

  const title = String(body.title ?? "").trim();
  if (!title) throw new ApiError(422, "নোটের শিরোনাম লিখুন।", { title: "শিরোনাম লিখুন।" });

  const content = sanitizeNoteHtml(String(body.content ?? ""));
  if (!content) throw new ApiError(422, "নোটের ভেতরের লেখা খালি।", { content: "লেখা খালি।" });
  if (content.length > MAX_CONTENT) throw new ApiError(422, "নোটটি খুব বড় হয়ে গেছে।");

  const subjectId = Number(body.subjectId) || 0;
  const [subject] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.id, subjectId));
  if (!subject) {
    throw new ApiError(422, "ক্যাটাগরি বেছে নিন।", { subjectId: "ক্যাটাগরি নেই।" });
  }

  let topicId: number | null = null;
  const rawTopic = Number(body.topicId) || 0;
  if (rawTopic) {
    const [topic] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.id, rawTopic), eq(topics.subjectId, subjectId)));
    if (!topic) throw new ApiError(422, "এই ক্যাটাগরিতে এই টপিকটি নেই।", { topicId: "টপিক নেই।" });
    topicId = topic.id;
  }

  const published = body.published !== false;
  const existing = await getNoteFor(subjectId, topicId ?? undefined);
  if (existing) {
    await saveRevision(existing, (await requireAdmin()).id);
    const [row] = await db
      .update(chapterNotes)
      .set({ title, content, published, updatedAt: new Date() })
      .where(eq(chapterNotes.id, existing.id))
      .returning({ id: chapterNotes.id });
    return Response.json({ id: row.id, updated: true });
  }
  const [row] = await db
    .insert(chapterNotes)
    .values({ subjectId, topicId, title, content, published })
    .returning({ id: chapterNotes.id });
  return Response.json({ id: row.id }, { status: 201 });
});
