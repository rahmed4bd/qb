import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { createSession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { cleanText } from "@/lib/format";
import { ApiError, handle, readJson } from "@/lib/http";

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson(req);

  if ("name" in body) {
    const name = cleanText(body.name).slice(0, 80);
    if (name.length < 2) throw new ApiError(422, "আপনার নাম লিখুন।", { name: "আপনার নাম লিখুন।" });
    await db.update(users).set({ name }).where(eq(users.id, user.id));
    return Response.json({ ok: true });
  }

  const current = typeof body.current === "string" ? body.current : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 8 || password.length > 200) {
    throw new ApiError(422, "নতুন পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।", {
      password: "নতুন পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।",
    });
  }
  const [row] = await db
    .select({ hash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id));
  if (!(await verifyPassword(current, row.hash))) {
    throw new ApiError(422, "বর্তমান পাসওয়ার্ড মিলছে না।", {
      current: "বর্তমান পাসওয়ার্ড মিলছে না।",
    });
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(password) })
    .where(eq(users.id, user.id));
  // অন্য সব ডিভাইস থেকে লগআউট
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  await createSession(user.id);
  return Response.json({ ok: true });
});
