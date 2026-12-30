import { db } from "@/db";
import { questions, questionSetItems, questionSets } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { listSets, newSlug } from "@/lib/sets";
import { inArray } from "drizzle-orm";

export const GET = handle(async () => {
  await requireAdmin();
  const sets = await listSets();
  return Response.json({ sets });
});

export const POST = handle(async (req: Request) => {
  const user = await requireAdmin();
  const body = await readJson(req);
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim() || null;
  const ids: unknown = body.questionIds;
  if (!title) throw new ApiError(422, "সেটের নাম দিন।", { title: "সেটের নাম দিন।" });
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ApiError(422, "অন্তত একটি প্রশ্ন বাছাই করুন।");
  }
  const questionIds = [...new Set(ids.map((v) => Number(v)))].filter(
    (n) => Number.isInteger(n) && n > 0,
  );
  if (questionIds.length !== ids.length) throw new ApiError(422, "প্রশ্ন-তালিকা ঠিক নেই।");
  if (questionIds.length > 200) throw new ApiError(422, "এক সেটে সর্বোচ্চ ২০০টি প্রশ্ন।");

  const found = await db
    .select({ id: questions.id })
    .from(questions)
    .where(inArray(questions.id, questionIds));
  if (found.length !== questionIds.length) {
    throw new ApiError(422, "কিছু প্রশ্ন খুঁজে পাওয়া যায়নি।");
  }

  const id = await db.transaction(async (tx) => {
    const [set] = await tx
      .insert(questionSets)
      .values({ title, description, slug: newSlug(), createdBy: user.id })
      .returning({ id: questionSets.id });
    await tx.insert(questionSetItems).values(
      questionIds.map((questionId, i) => ({ setId: set.id, questionId, position: i })),
    );
    return set.id;
  });
  return Response.json({ id }, { status: 201 });
});
