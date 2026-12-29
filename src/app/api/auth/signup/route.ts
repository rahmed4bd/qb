import { count, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, hashPassword } from "@/lib/auth";
import { ApiError, handle, readJson } from "@/lib/http";
import { validateCredentials } from "@/lib/validate";

export const POST = handle(async (req: Request) => {
  const { name, email, password, fields, valid } = validateCredentials(await readJson(req), true);
  if (!valid) throw new ApiError(422, "চিহ্নিত ঘরগুলো ঠিক করুন।", fields);

  const passwordHash = await hashPassword(password);
  const user = await db.transaction(async (tx) => {
    // The very first account owns the site and becomes the admin.
    await tx.execute(sql`select pg_advisory_xact_lock(724002)`);
    const [{ total }] = await tx.select({ total: count() }).from(users);
    const [created] = await tx
      .insert(users)
      .values({ name, email, passwordHash, role: total === 0 ? "admin" : "member" })
      .onConflictDoNothing()
      .returning({ id: users.id, role: users.role });
    return created;
  });
  if (!user) {
    const message = "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। লগইন করুন।";
    throw new ApiError(409, message, { email: message });
  }
  await createSession(user.id);
  return Response.json({ role: user.role }, { status: 201 });
});
