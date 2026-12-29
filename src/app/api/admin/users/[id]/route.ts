import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId, readJson } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const admin = await requireAdmin();
  const id = parseId((await ctx.params).id);
  if (id === admin.id) {
    throw new ApiError(409, "নিজের ভূমিকা বা পাসওয়ার্ড এখান থেকে বদলানো যায় না।");
  }
  const body = await readJson(req);

  if (body.role === "admin" || body.role === "member") {
    await db.update(users).set({ role: body.role }).where(eq(users.id, id));
  } else if (typeof body.password === "string") {
    if (body.password.length < 8 || body.password.length > 200) {
      throw new ApiError(422, "পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।");
    }
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(body.password) })
      .where(eq(users.id, id));
    await db.delete(sessions).where(eq(sessions.userId, id));
  } else {
    throw new ApiError(400, "কী বদলাতে হবে বোঝা যায়নি।");
  }
  return Response.json({ ok: true });
});
