import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Pagination, QuestionList } from "@/components/question-list";
import { pageUser } from "@/lib/auth";
import { listQuestions } from "@/lib/questions";

export const metadata: Metadata = { title: "সংরক্ষিত প্রশ্ন" };

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await pageUser("/saved");
  const { rows, total, page, pages, first } = await listQuestions({
    savedBy: user.id,
    status: "published",
    page: Number((await searchParams).page) || 1,
  });
  return (
    <div className="shell max-w-4xl pt-8">
      <h1 className="mb-6 text-3xl">সংরক্ষিত প্রশ্ন</h1>
      {total === 0 ? (
        <Empty title="এখনো কিছু সংরক্ষণ করেননি">
          <p>যে প্রশ্ন আবার দেখতে চান, তার নিচে ‘সংরক্ষণ’ চাপুন। সেটি এখানে জমা থাকবে।</p>
          <Link href="/questions" className="btn btn-primary mt-5">
            প্রশ্নব্যাংকে যান
          </Link>
        </Empty>
      ) : (
        <>
          <QuestionList rows={rows} first={first} user={user} />
          <Pagination page={page} pages={pages} hrefFor={(p) => `/saved?page=${p}`} />
        </>
      )}
    </div>
  );
}
