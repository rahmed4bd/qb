import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, exams, questions, subjects, type ExamItem } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { inTopic } from "@/lib/questions";
import { getTaxonomy, locate } from "@/lib/taxonomy";

const COUNTS = [5, 10, 20, 30, 50, 100];
const NEGATIVE = [0, 0.25, 0.5];

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson(req);
  const count = Number(body.count);
  const minutes = Number(body.minutes);
  const negativeMark = Number(body.negativeMark);
  if (!COUNTS.includes(count) || !NEGATIVE.includes(negativeMark)) {
    throw new ApiError(422, "পরীক্ষার সেটিং ঠিক নেই।");
  }
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
    throw new ApiError(422, "সময় ১ থেকে ১৮০ মিনিটের মধ্যে দিন।", {
      minutes: "সময় ১ থেকে ১৮০ মিনিটের মধ্যে দিন।",
    });
  }
  const categoryId = Number(body.categoryId) || 0;
  const place = locate(
    await getTaxonomy(),
    Number(body.subjectId) || undefined,
    Number(body.topicId) || undefined,
  );
  const topicId = place.subTopic?.id ?? place.topic?.id;

  const rows = await db
    .select({
      id: questions.id,
      text: questions.text,
      options: questions.options,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      mathTex: questions.mathTex,
      subject: subjects.name,
      category: categories.name,
    })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .innerJoin(categories, eq(categories.id, questions.categoryId))
    .where(
      and(
        eq(questions.status, "published"),
        eq(questions.type, "mcq"),
        place.subject ? eq(questions.subjectId, place.subject.id) : undefined,
        topicId ? inTopic(topicId) : undefined,
        categoryId ? eq(questions.categoryId, categoryId) : undefined,
      ),
    )
    .orderBy(sql`random()`)
    .limit(count);
  if (rows.length === 0) {
    throw new ApiError(422, "এই বাছাইয়ে কোনো MCQ প্রশ্ন নেই। অন্য ক্যাটাগরি বা পরীক্ষা বেছে নিন।");
  }

  const items: ExamItem[] = rows.map((r) => ({
    questionId: r.id,
    text: r.text,
    options: r.options,
    correctIndex: r.correctIndex ?? 0,
    explanation: r.explanation,
    mathTex: r.mathTex ?? undefined,
    subject: r.subject,
    chosen: null,
  }));
  const names = [place.subject?.name, place.topic?.name, place.subTopic?.name];
  const parts = [categoryId ? rows[0].category : "", names.filter(Boolean).join(" / ")];
  const [exam] = await db
    .insert(exams)
    .values({
      userId: user.id,
      title: parts.filter(Boolean).join(" · ") || "সব ক্যাটাগরি মিলিয়ে",
      items,
      negativeMark,
      deadline: new Date(Date.now() + minutes * 60_000),
    })
    .returning({ id: exams.id });
  return Response.json({ id: exam.id }, { status: 201 });
});
