import { db } from "@/db";
import { papers } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { readPaper } from "@/lib/papers";

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const values = readPaper(await readJson(req));
  const [row] = await db
    .insert(papers)
    .values(values)
    .onConflictDoNothing()
    .returning({ id: papers.id });
  if (!row) {
    const message = "এই নামে আগেই একটি প্রশ্নপত্র আছে।";
    throw new ApiError(409, message, { title: message });
  }
  return Response.json({ id: row.id }, { status: 201 });
});
