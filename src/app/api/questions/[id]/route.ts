import { eq } from "drizzle-orm";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { canEdit, knownIds } from "@/lib/questions";
import { resolveTopic } from "@/lib/taxonomy";
import { validateQuestion } from "@/lib/validate";

type Ctx = { params: Promise<{ id: string }> };

async function editable(ctx: Ctx) {
  const user = await requireUser();
  const id = parseId((await ctx.params).id);
  const [question] = await db
    .select({ id: questions.id, authorId: questions.authorId })
    .from(questions)
    .where(eq(questions.id, id));
  if (!question) throw new ApiError(404, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");
  if (!canEdit(user, question)) throw new ApiError(403, "এই প্রশ্ন বদলানোর অনুমতি আপনার নেই।");
  return { user, id };
}

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const { user, id } = await editable(ctx);
  const { data, errors } = validateQuestion(await readJson(req), await knownIds());
  if (errors) throw new ApiError(422, "চিহ্নিত ঘরগুলো ঠিক করুন।", errors);
  // সদস্যের সম্পাদনা আবার যাচাইয়ে যায়; অ্যাডমিনের সম্পাদনায় অবস্থা একই থাকে
  const isAdmin = user.role === "admin";
  const review = isAdmin ? {} : { status: "pending" as const, reviewNote: "" };
  const { topic, subTopic, ...values } = data;
  await db.transaction(async (tx) => {
    const topicId = await resolveTopic(tx, data.subjectId, topic, subTopic, isAdmin);
    await tx
      .update(questions)
      .set({ ...values, topicId, ...review, updatedAt: new Date() })
      .where(eq(questions.id, id));
  });
  return Response.json({ id });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await editable(ctx);
  await db.delete(questions).where(eq(questions.id, id));
  return Response.json({ ok: true });
});
