import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ApiError } from "@/lib/http";
import type { SessionUser } from "@/lib/auth";

const DEFAULT_LIMIT = 20;

/** প্রতি-ইউজার দৈনিক AI-ব্যবহার-সীমা (AI_DAILY_LIMIT দিয়ে বদলানো যায়) */
export function aiLimit(): number {
  const n = Number(process.env.AI_DAILY_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_LIMIT;
}

/** লগইন-ছাড়া (ai-explain) অনুরোধ হলে IP হ্যাশ দিয়ে পরিচয় — কাঁচা IP DB-তে রাখা হয় না */
function requestKey(req: Request): string | null {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim();
  if (!ip) return null;
  return `ip:${createHash("sha256").update(ip).digest("hex").slice(0, 24)}`;
}

function slotKey(req: Request, user: SessionUser | null): string | null {
  if (user) return `user:${user.id}`;
  return requestKey(req);
}

/**
 * আজকের (এশিয়া/ঢাকা তারিখ) জন্য একটি AI-স্লট সংরক্ষণ করে; সীমা শেষ থাকলে 429।
 * অ্যাডমিন-ব্যবহারকারী সীমার বাইরে। সংরক্ষণ এক কোয়েরিতে অ্যাটমিক —
 * INSERT ... ON CONFLICT ... WHERE count < সীমা RETURNING খালি হলেই সীমা শেষ।
 */
export async function reserveAiSlot(req: Request, user: SessionUser | null): Promise<void> {
  if (user?.role === "admin") return;
  const key = slotKey(req, user);
  if (!key) return; // পরিচয় না পেলে সীমাবদ্ধ করার উপায় নেই
  const limit = aiLimit();
  const reserved = await db.execute(sql`
    INSERT INTO ai_usage (key, day, count)
    VALUES (${key}, (now() AT TIME ZONE 'Asia/Dhaka')::date, 1)
    ON CONFLICT (key, day) DO UPDATE SET count = ai_usage.count + 1
    WHERE ai_usage.count < ${limit}
    RETURNING count
  `);
  if (reserved.rows.length === 0) {
    throw new ApiError(
      429,
      `কিউবি সহকারীর আজকের ব্যবহার-সীমা শেষ (দিনে ${limit} বার) — কাল আবার চেষ্টা করুন।`,
    );
  }
}

/** উত্তর তৈরি ব্যর্থ হলে সংরক্ষিত স্লটটি ফেরত দেওয়া — ব্যর্থ-চেষ্টাও ইউজারের কোটা না খায় */
export async function releaseAiSlot(req: Request, user: SessionUser | null): Promise<void> {
  if (user?.role === "admin") return;
  const key = slotKey(req, user);
  if (!key) return;
  await db.execute(sql`
    UPDATE ai_usage SET count = GREATEST(count - 1, 0)
    WHERE key = ${key} AND day = (now() AT TIME ZONE 'Asia/Dhaka')::date
  `);
}
