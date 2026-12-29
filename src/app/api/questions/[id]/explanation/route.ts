import { eq } from "drizzle-orm";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { canEdit } from "@/lib/questions";
import { cleanText } from "@/lib/format";

type Ctx = { params: Promise<{ id: string }> };

/** প্রশ্নের ব্যাখ্যা স্থায়ীভাবে বসানো (লেখক বা অ্যাডমিন; AI-এর প্রস্তাবও এভাবেই সেট হয়) */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const id = parseId((await ctx.params).id);
  const [question] = await db
    .select({ authorId: questions.authorId })
    .from(questions)
    .where(eq(questions.id, id));
  if (!question) throw new ApiError(404, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");
  if (!canEdit(user, question)) throw new ApiError(403, "এই প্রশ্ন বদলানোর অনুমতি আপনার নেই।");

  const body = await readJson(req);
  const explanation = cleanText(body.explanation);
  if (!explanation) throw new ApiError(422, "ব্যাখ্যা খালি রাখা যাবে না।");
  if (explanation.length > 4000) throw new ApiError(422, "ব্যাখ্যাটি খুব লম্বা হয়ে গেছে।");

  // updatedAt বদলানোর ফলে চালুর সময়ের নমুনা-সংশোধন এই প্রশ্নে আর হাত দেবে না
  await db
    .update(questions)
    .set({ explanation, updatedAt: new Date() })
    .where(eq(questions.id, id));
  return Response.json({ ok: true });
});
