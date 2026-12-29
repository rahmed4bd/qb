import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteButton } from "@/components/delete-button";
import { LatexSetting } from "@/components/math-text";
import { Empty, Pagination } from "@/components/question-list";
import { LogoutButton, SimpleForm } from "@/components/simple-form";
import { pageUser } from "@/lib/auth";
import { STATUS_LABEL, bn, pathText } from "@/lib/format";
import { listQuestions } from "@/lib/questions";

export const metadata: Metadata = { title: "আমার পাতা" };

export default async function MyPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await pageUser("/my");
  const { rows, total, page, pages, first } = await listQuestions({
    authorId: user.id,
    order: "new",
    page: Number((await searchParams).page) || 1,
  });
  return (
    <div className="shell pt-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl">{user.name}</h1>
          <p className="text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {user.role === "admin" && (
            <Link href="/admin" className="btn btn-primary">
              অ্যাডমিন প্যানেল
            </Link>
          )}
          <Link href="/saved" className="btn btn-line">
            সংরক্ষিত প্রশ্ন
          </Link>
          <LogoutButton />
        </div>
      </div>

      <section className="mt-8 rounded-md border border-omr-line p-4 sm:p-6">
        <h2 className="mb-4 text-xl">সেটিংস</h2>
        <LatexSetting />
      </section>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl">
              আমার প্রশ্ন{" "}
              <span className="text-base font-normal text-muted">{bn(total)}টি</span>
            </h2>
            <Link href="/questions/new" className="btn btn-line btn-sm">
              প্রশ্ন যুক্ত করুন
            </Link>
          </div>
          {total === 0 ? (
            <Empty title="আপনি এখনো প্রশ্ন যুক্ত করেননি">
              <p>আপনার জানা প্রশ্ন লিখুন। পরে এখান থেকেই সম্পাদনা বা মোছা যাবে।</p>
            </Empty>
          ) : (
            <ol start={first} className="divide-y divide-omr-line border-y border-omr-line">
              {rows.map((q, i) => (
                <li key={q.id} className="py-4">
                  <Link
                    href={`/questions/${q.id}`}
                    className="flex gap-2.5 font-serif text-lg font-semibold hover:text-omr"
                  >
                    <span className="flex-none font-sans text-omr">{bn(first + i)}.</span>
                    <span className="line-clamp-2 min-w-0">{q.text}</span>
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
                    <span className="text-muted">{pathText(q)}</span>
                    <span
                      className={`font-semibold ${q.status === "published" ? "text-correct" : "text-wrong"}`}
                    >
                      {STATUS_LABEL[q.status]}
                    </span>
                    <span className="ml-auto flex">
                      <Link
                        href={`/questions/${q.id}/edit`}
                        className="btn btn-sm text-omr hover:bg-omr-tint"
                      >
                        <Pencil className="size-4" aria-hidden />
                        সম্পাদনা
                      </Link>
                      <DeleteButton
                        endpoint={`/api/questions/${q.id}`}
                        title="প্রশ্নটি মুছবেন?"
                        detail="প্রশ্নটি স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না।"
                      />
                    </span>
                  </div>
                  {q.status === "rejected" && q.reviewNote && (
                    <p className="mt-1 text-sm">অ্যাডমিনের মন্তব্য: {q.reviewNote}</p>
                  )}
                </li>
              ))}
            </ol>
          )}
          <Pagination page={page} pages={pages} hrefFor={(p) => `/my?page=${p}`} />
        </section>

        <aside className="grid content-start gap-10">
          <section>
            <h2 className="mb-4 text-xl">নাম বদলান</h2>
            <SimpleForm
              endpoint="/api/account"
              method="PATCH"
              fields={[
                { name: "name", label: "নাম", autoComplete: "name", defaultValue: user.name },
              ]}
              submitLabel="নাম সেভ করুন"
              success="নাম বদলানো হয়েছে।"
            />
          </section>
          <section>
            <h2 className="mb-4 text-xl">পাসওয়ার্ড বদলান</h2>
            <SimpleForm
              endpoint="/api/account"
              method="PATCH"
              fields={[
                {
                  name: "current",
                  label: "বর্তমান পাসওয়ার্ড",
                  type: "password",
                  autoComplete: "current-password",
                },
                {
                  name: "password",
                  label: "নতুন পাসওয়ার্ড",
                  type: "password",
                  autoComplete: "new-password",
                  hint: "অন্তত ৮ অক্ষর",
                },
              ]}
              submitLabel="পাসওয়ার্ড সেভ করুন"
              success="পাসওয়ার্ড বদলেছে। অন্য সব ডিভাইস থেকে লগআউট হয়ে গেছে।"
            />
          </section>
        </aside>
      </div>
    </div>
  );
}
