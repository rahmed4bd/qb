import { eq } from "drizzle-orm";
import { db } from "@/db";
import { papers } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { importQuestions, readDefaults } from "@/lib/importer";
import { cleanSection } from "@/lib/papers";

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const body = await readJson(req);
  if (typeof body.text !== "string" || !body.text.trim()) {
    throw new ApiError(422, "আগে প্রশ্নগুলো লিখুন, পেস্ট করুন অথবা ফাইল বেছে নিন।");
  }
  const paperId = Number(body.paperId) || 0;
  const defaults = readDefaults(body);
  if (paperId && !defaults.categoryId) {
    // পরীক্ষার ধরন আলাদা করে না বাছলে প্রশ্নপত্রেরটিই বসে
    const [paper] = await db.select().from(papers).where(eq(papers.id, paperId));
    defaults.categoryId = paper?.categoryId ?? undefined;
  }
  return Response.json(
    await importQuestions({
      text: body.text,
      defaults,
      adminId: admin.id,
      commit: body.commit === true,
      paper: paperId ? { id: paperId, section: cleanSection(body.section) } : undefined,
    }),
  );
});
