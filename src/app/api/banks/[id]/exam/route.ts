import { db } from "@/db";
import { exams, type ExamItem } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { getPaper } from "@/lib/papers";

type Ctx = { params: Promise<{ id: string }> };

/** প্রশ্নপত্রের MCQ অংশ ছাপা ক্রমেই, তার নিজের সময় ও কাটা নম্বরে পরীক্ষা */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  await readJson(req);
  const found = await getPaper(parseId((await ctx.params).id), false);
  if (!found) throw new ApiError(404, "প্রশ্নপত্রটি খুঁজে পাওয়া যায়নি।");

  const items: ExamItem[] = found.sections.flatMap((section) =>
    section.items
      .filter((i) => i.question.type === "mcq")
      .map(({ question: q }) => ({
        questionId: q.id,
        text: q.text,
        options: q.options,
        correctIndex: q.correctIndex ?? 0,
        explanation: q.explanation,
        mathTex: q.mathTex ?? undefined,
        subject: q.subject,
        section: section.name,
        chosen: null,
      })),
  );
  if (items.length === 0) throw new ApiError(422, "এই প্রশ্নপত্রে কোনো MCQ নেই।");

  const { paper } = found;
  const [exam] = await db
    .insert(exams)
    .values({
      userId: user.id,
      title: paper.title,
      items,
      negativeMark: paper.negativeMark,
      deadline: new Date(Date.now() + paper.minutes * 60_000),
    })
    .returning({ id: exams.id });
  return Response.json({ id: exam.id }, { status: 201 });
});
