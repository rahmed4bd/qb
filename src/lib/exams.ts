import { and, desc, eq, isNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { exams, type ExamItem } from "@/db/schema";
import { ApiError } from "@/lib/http";

/** ধীর নেটওয়ার্কের জন্য সময় শেষের পরও কয়েক সেকেন্ড ছাড় */
const GRACE_MS = 15_000;

function grade(items: ExamItem[], negativeMark: number) {
  // সঠিক উত্তর নেই এমন প্রশ্নে (correctIndex নিল) যেকোনো দাগানো সঠিক-ভুল বা কাটা গণ্য হয় না
  const gradable = items.filter((i) => i.correctIndex !== null);
  const correct = gradable.filter((i) => i.chosen === i.correctIndex).length;
  const wrong = gradable.filter((i) => i.chosen !== null && i.chosen !== i.correctIndex).length;
  return { correct, wrong, score: correct - wrong * negativeMark };
}

function applyAnswers(items: ExamItem[], answers: unknown): ExamItem[] {
  if (!Array.isArray(answers) || answers.length !== items.length) {
    throw new ApiError(400, "উত্তরপত্র পড়া যায়নি।");
  }
  return items.map((item, i) => {
    const a: unknown = answers[i];
    const valid = typeof a === "number" && Number.isInteger(a) && a >= 0 && a < item.options.length;
    return { ...item, chosen: valid ? a : null };
  });
}

/** উত্তর সেভ করে; submit=true হলে খাতা জমা নিয়ে নম্বর দেয়। */
export async function saveAnswers(
  examId: number,
  userId: number,
  answers: unknown,
  submit: boolean,
) {
  await db.transaction(async (tx) => {
    const [exam] = await tx
      .select()
      .from(exams)
      .where(and(eq(exams.id, examId), eq(exams.userId, userId)))
      .for("update");
    if (!exam) throw new ApiError(404, "পরীক্ষাটি খুঁজে পাওয়া যায়নি।");
    if (exam.submittedAt) {
      if (submit) return;
      throw new ApiError(409, "এই পরীক্ষা আগেই জমা হয়েছে।");
    }
    const late = Date.now() > exam.deadline.getTime() + GRACE_MS;
    if (late && !submit) throw new ApiError(409, "পরীক্ষার সময় শেষ।");
    // সময় পেরিয়ে গেলে শেষ সেভ করা উত্তরগুলোই গণনা হয়
    const items = late ? exam.items : applyAnswers(exam.items, answers);
    await tx
      .update(exams)
      .set(
        submit
          ? { items, submittedAt: new Date(), ...grade(items, exam.negativeMark) }
          : { items },
      )
      .where(eq(exams.id, examId));
  });
}

/** সময় শেষ কিন্তু জমা হয়নি, এমন পরীক্ষাগুলোর নম্বর বসিয়ে দেয়। */
export async function finalizeExpired(userId: number) {
  const open = await db
    .select()
    .from(exams)
    .where(
      and(
        eq(exams.userId, userId),
        isNull(exams.submittedAt),
        lt(exams.deadline, new Date(Date.now() - GRACE_MS)),
      ),
    );
  for (const exam of open) {
    await db
      .update(exams)
      .set({ submittedAt: exam.deadline, ...grade(exam.items, exam.negativeMark) })
      .where(and(eq(exams.id, exam.id), isNull(exams.submittedAt)));
  }
}

export async function listExams(userId: number) {
  await finalizeExpired(userId);
  return db
    .select()
    .from(exams)
    .where(eq(exams.userId, userId))
    .orderBy(desc(exams.startedAt))
    .limit(50);
}

export async function getExam(id: number, userId: number) {
  await finalizeExpired(userId);
  const [exam] = await db
    .select()
    .from(exams)
    .where(and(eq(exams.id, id), eq(exams.userId, userId)));
  return exam ?? null;
}

export function subjectAccuracy(rows: { items: ExamItem[]; submittedAt: Date | null }[]) {
  const stats = new Map<string, { answered: number; correct: number }>();
  for (const row of rows) {
    if (!row.submittedAt) continue;
    for (const item of row.items) {
      if (item.correctIndex === null || item.chosen === null) continue;
      const s = stats.get(item.subject) ?? { answered: 0, correct: 0 };
      s.answered += 1;
      if (item.chosen === item.correctIndex) s.correct += 1;
      stats.set(item.subject, s);
    }
  }
  return [...stats]
    .map(([subject, s]) => ({
      subject,
      ...s,
      percent: Math.round((s.correct / s.answered) * 100),
    }))
    .sort((a, b) => a.percent - b.percent);
}
