import type { Metadata } from "next";
import Link from "next/link";
import { BankTabs } from "@/components/bank-tabs";
import { PaperList } from "@/components/paper-list";
import { Empty } from "@/components/question-list";
import { getUser } from "@/lib/auth";
import { listPapers } from "@/lib/papers";

export const metadata: Metadata = { title: "প্রশ্নব্যাংক" };
export const dynamic = "force-dynamic";

export default async function BanksPage() {
  const user = await getUser();
  const isAdmin = user?.role === "admin";
  const papers = await listPapers(isAdmin);
  return (
    <div className="shell max-w-4xl pt-6">
      <BankTabs current="/banks" />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">প্রশ্নব্যাংক</h1>
        {isAdmin && (
          <Link href="/admin/banks" className="btn btn-line btn-sm">
            প্রশ্নপত্র যোগ ও সম্পাদনা
          </Link>
        )}
      </div>
      {papers.length === 0 ? (
        <Empty title="এখনো কোনো প্রশ্নপত্র নেই">
          <p>অ্যাডমিন প্রশ্নপত্র যোগ করলে এখানে দেখা যাবে।</p>
        </Empty>
      ) : (
        <PaperList papers={papers} heading="h2" />
      )}
    </div>
  );
}
