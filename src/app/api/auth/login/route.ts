import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, verifyPassword } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";

const WINDOW_MS = 10 * 60_000;
const MAX_FAILS = 8;
const fails = new Map<string, { n: number; until: number }>();

export const POST = handle(async (req: Request) => {
  const body = await readJson(req);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 200) : "";
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";

  const now = Date.now();
  for (const [key, entry] of fails) if (entry.until < now) fails.delete(key);
  const entry = fails.get(email);
  if (entry && entry.n >= MAX_FAILS) {
    throw new ApiError(429, "অনেকবার ভুল হয়েছে। ১০ মিনিট পর আবার চেষ্টা করুন।");
  }

  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Verify against a dummy hash too, so response time does not reveal registered emails.
  const ok = await verifyPassword(password, user?.passwordHash ?? `x:${"0".repeat(128)}`);
  if (!user || !ok) {
    fails.set(email, { n: (entry?.n ?? 0) + 1, until: now + WINDOW_MS });
    throw new ApiError(401, "ইমেইল বা পাসওয়ার্ড মিলছে না।");
  }
  fails.delete(email);
  await createSession(user.id);
  return Response.json({ ok: true });
});
