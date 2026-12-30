import { eq } from "drizzle-orm";
import { db } from "@/db";
import { exams, questionSets, type ExamItem } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle } from "@/lib/http";
import { getSetBySlug } from "@/lib/sets";

type Ctx = { params: Promise<{ slug: string }> };

/** সেটের প্রশ্নগুলো ঠিক ক্রমেই, ইউজারের সময় ও কাটা নম্বরে মক-পরীক্ষা */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { slug } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    minutes?: number;
    negativeMark?: number;
  };
  const found = await getSetBySlug(slug);
  if (!found) throw new ApiError(404, "সেটটি খুঁজে পাওয়া যায়নি।");
  if (found.questions.length === 0) throw new ApiError(422, "এই সেটে কোনো প্রশ্ন নেই।");

  const minutes = Math.min(180, Math.max(1, Math.floor(Number(body.minutes) || found.questions.length)));
  const negativeMark = [0, 0.25, 0.5].includes(Number(body.negativeMark)) ? Number(body.negativeMark) : 0;

  const items: ExamItem[] = found.questions.map((q) => ({
    questionId: q.id,
    text: q.text,
    options: q.options,
    correctIndex: q.correctIndex ?? 0,
    explanation: q.explanation,
    mathTex: q.mathTex ?? undefined,
    subject: q.subject,
    chosen: null,
  }));

  const [exam] = await db
    .insert(exams)
    .values({
      userId: user.id,
      title: found.set.title,
      items,
      negativeMark,
      deadline: new Date(Date.now() + minutes * 60_000),
    })
    .returning({ id: exams.id });
  return Response.json({ id: exam.id }, { status: 201 });
});
