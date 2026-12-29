import { getUser } from "@/lib/auth";
import { handle } from "@/lib/http";

/** লগইনের পর ব্রাউজার সত্যিই সেশন ধরে রেখেছে কি না, তা মিলিয়ে দেখার জন্য */
export const GET = handle(async () =>
  Response.json(
    { signedIn: (await getUser()) !== null },
    { headers: { "cache-control": "no-store" } },
  ),
);
