import { runVerifyBatch } from "@/lib/verify-runner";

/**
 * Vercel-ক্রন: প্রতিদিন নির্দিষ্ট-সংখ্যক প্রশ্ন অনলাইনে সত্যায়িত করে।
 * সুরক্ষা: CRON_SECRET সেট থাকলে Vercel নিজেই `Authorization: Bearer …` পাঠায়।
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // সিক্রেট না-সেট হলে লক নেই (সে-ক্ষেত্রে রুট পাবলিক — সেট করা বাঞ্ছনীয়)
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const limit = Math.max(1, Math.min(25, Number(process.env.VERIFY_BATCH) || 20));
  const summary = await runVerifyBatch(limit);
  return Response.json(summary);
}

export const POST = GET;
