import { count, desc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { paperQuestions, papers, questions } from "@/db/schema";

/**
 * প্রশ্ন-ব্রাউজারের বাম-পাশের ফিল্টার-গ্রুপের গোনা (ফ্যাসেট)।
 * প্রকাশিত প্রশ্নের ওপর ভিত্তি করে; নতুন প্রশ্নপত্র যোগ হলে নিজে-ই বড় হয়।
 * ৫ মিনিটের ভাগ-করা ক্যাশ — প্রতি-অনুরোধে ডিবি-রাউন্ডট্রিপ খায় না।
 */

/** চাকরি-পরীক্ষার গ্রুপ (papers.bank) অনুযায়ী গোনা — বিসিএস, ব্যাংক নিয়োগ, ঢাবি ইত্যাদি */
export const bankFacets = unstable_cache(
  async () =>
    db
      .select({ bank: papers.bank, count: count() })
      .from(paperQuestions)
      .innerJoin(papers, eq(papers.id, paperQuestions.paperId))
      .innerJoin(questions, eq(questions.id, paperQuestions.questionId))
      .where(eq(questions.status, "published"))
      .groupBy(papers.bank)
      .orderBy(desc(count())),
  ["bank-facets"],
  { revalidate: 300, tags: ["facets"] },
);

/** বছর অনুযায়ী গোনা — যে-বছরগুলোর প্রশ্ন ব্যাংকে আছে শুধু সেগুলোই দেখায় */
export const yearFacets = unstable_cache(
  async () =>
    db
      .select({ year: questions.year, count: count() })
      .from(questions)
      .where(eq(questions.status, "published"))
      .groupBy(questions.year)
      .orderBy(desc(questions.year)),
  ["year-facets"],
  { revalidate: 300, tags: ["facets"] },
);
