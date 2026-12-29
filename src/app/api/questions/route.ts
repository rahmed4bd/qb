import { db } from "@/db";
import { questions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { knownIds } from "@/lib/questions";
import { resolveTopic } from "@/lib/taxonomy";
import { validateQuestion } from "@/lib/validate";

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { data, errors } = validateQuestion(await readJson(req), await knownIds());
  if (errors) throw new ApiError(422, "চিহ্নিত ঘরগুলো ঠিক করুন।", errors);
  const isAdmin = user.role === "admin";
  const status = isAdmin ? "published" : "pending";
  const { topic, subTopic, ...values } = data;
  const id = await db.transaction(async (tx) => {
    const topicId = await resolveTopic(tx, data.subjectId, topic, subTopic, isAdmin);
    const [row] = await tx
      .insert(questions)
      .values({ ...values, topicId, status, authorId: user.id })
      .returning({ id: questions.id });
    return row.id;
  });
  return Response.json({ id, status }, { status: 201 });
});
