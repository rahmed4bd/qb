import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { sessions, users, type Role } from "@/db/schema";
import { ApiError } from "@/lib/http";

const COOKIE = "qb_session";
const SESSION_DAYS = 30;
const scryptAsync = promisify(scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;

export type SessionUser = { id: number; name: string; email: string; role: Role };

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = await scryptAsync(password, salt, 64);
  return `${salt}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  const key = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === key.length && timingSafeEqual(expected, key);
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });

  (await cookies()).set(COOKIE, token, { ...(await cookieOptions()), expires: expiresAt });
}

/**
 * Over HTTPS the cookie is SameSite=None and Partitioned, so sign-in also survives when the
 * site is embedded in another page (such as a preview pane). The browser's own Origin header
 * is trusted first because a proxy may not forward the protocol. CSRF is handled by the JSON
 * content-type check in readJson().
 */
async function cookieOptions() {
  const head = await headers();
  const secure = [head.get("origin"), head.get("referer"), head.get("x-forwarded-proto")].some(
    (value) => value?.startsWith("https"),
  );
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? ("none" as const) : ("lax" as const),
    partitioned: secure,
    path: "/",
  };
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  jar.set(COOKIE, "", { ...(await cookieOptions()), maxAge: 0 });
}

export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) throw new ApiError(401, "আগে লগইন করুন।");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new ApiError(403, "এই কাজটি শুধু অ্যাডমিন করতে পারেন।");
  return user;
}

/** পেজের জন্য: লগইন না থাকলে লগইন পেজে পাঠায়, পরে একই পেজে ফিরিয়ে আনে। */
export async function pageUser(next: string): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function pageAdmin(next: string): Promise<SessionUser> {
  const user = await pageUser(next);
  if (user.role !== "admin") redirect("/");
  return user;
}

export function safeNext(value: unknown): string {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : "/";
}
