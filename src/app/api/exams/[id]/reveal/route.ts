import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { exams } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

/** সঠিক উত্তর নেই এমন প্রশ্নের (correctIndex নিল) ব্যাখ্যা পরীক্ষা-চলাকালীনই খোলা;
 * অন্য প্রশ্নের ব্যাখ্যা কখনোই এ পথে যায় না, যাতে চলন্ত পরীক্ষায় উত্তর ফাঁস না হয়। */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const body = await readJson(req);
  const index = Number(body.index);
  const [exam] = await db
    .select()
    .from(exams)
    .where(and(eq(exams.id, parseId((await ctx.params).id)), eq(exams.userId, user.id)));
  if (!exam || exam.submittedAt) throw new ApiError(404, "পরীক্ষাটি খুঁজে পাওয়া যায়নি।");
  const item = Number.isInteger(index) ? exam.items?.[index] : undefined;
  if (!item) throw new ApiError(400, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");
  if (item.correctIndex !== null)
    throw new ApiError(403, "এই প্রশ্নের ব্যাখ্যা পরীক্ষা-চলাকালীন দেখানো হয় না।");
  return Response.json({ explanation: item.explanation });
});
