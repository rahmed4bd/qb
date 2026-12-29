import { Search } from "lucide-react";
import Link from "next/link";
import { PaperList } from "@/components/paper-list";
import { QuestionItem } from "@/components/question-item";
import { getUser } from "@/lib/auth";
import { bn } from "@/lib/format";
import { listPapers } from "@/lib/papers";
import { randomQuestion, savedIds } from "@/lib/questions";
import { getTaxonomy, withoutEmpty } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

/** একটি ক্যাটাগরির নিচে এর বেশি সাব-ক্যাটাগরি হলে বাকিগুলো ভেতরের পাতায় */
const SHOWN = 16;

export default async function HomePage() {
  const [user, taxonomy, question, papers] = await Promise.all([
    getUser(),
    getTaxonomy(),
    randomQuestion(),
    listPapers(false),
  ]);
  const { subjects, categories } = withoutEmpty(taxonomy);
  const saved = question ? await savedIds(user, [question.id]) : new Set<number>();

  return (
    <>
      <section className="border-b border-omr-line bg-omr-tint">
        <div className="shell grid gap-10 py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:py-14">
          <div>
            <h1 className="text-4xl font-bold sm:text-5xl sm:leading-[1.3]">
              প্রশ্ন পড়ুন, দাগ দিন, ভুল থেকে শিখুন
            </h1>
            <p className="mt-4 max-w-md text-lg text-muted">
              চাকরি, ভর্তি ও বোর্ড পরীক্ষার প্রশ্ন, উত্তর আর ব্যাখ্যা এক জায়গায়।
            </p>
            <form action="/questions" className="mt-6 flex max-w-lg gap-2">
              <input
                type="search"
                name="q"
                aria-label="প্রশ্ন খুঁজুন"
                placeholder="যেমন: মুক্তিযুদ্ধ, সমাস, শতকরা"
                className="field"
              />
              <button type="submit" className="btn btn-primary">
                <Search className="size-5" aria-hidden />
                <span className="max-sm:sr-only">খুঁজুন</span>
              </button>
            </form>
            <p className="mt-5">
              <Link href="/exams" className="link">
                সময় ধরে পরীক্ষা দিন
              </Link>
            </p>
          </div>
          {question && (
            <div className="flex rounded-md border border-omr-mark bg-white">
              <div className="timing-marks my-5 ml-3 w-3 flex-none" aria-hidden />
              <div className="min-w-0 flex-1 p-4 sm:p-6">
                <QuestionItem
                  key={question.id}
                  question={question}
                  saved={saved.has(question.id)}
                  signedIn={!!user}
                  heading="h2"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {papers.length > 0 && (
        <section className="shell pt-12">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-2xl">প্রশ্নব্যাংক</h2>
            <Link href="/banks" className="link text-sm">
              সব প্রশ্নপত্র
            </Link>
          </div>
          <PaperList papers={papers.slice(0, 6)} heading="h3" />
        </section>
      )}

      <div className="shell grid gap-x-14 gap-y-12 pt-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section>
          <h2 className="text-2xl">ক্যাটাগরি</h2>
          <ul className="mt-3 divide-y divide-omr-line border-y border-omr-line">
            {subjects.map((s) => (
              <li key={s.id} className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="min-w-0">
                    <Link
                      href={`/questions?subject=${s.id}`}
                      className="flex min-h-10 items-center text-lg font-semibold hover:text-omr"
                    >
                      {s.name}
                    </Link>
                  </h3>
                  <span className="flex-none text-sm text-muted">{bn(s.published)}টি প্রশ্ন</span>
                </div>
                {s.topics.length > 0 && (
                  <ul className="flex flex-wrap gap-x-5 text-sm">
                    {s.topics.slice(0, SHOWN).map((t) => (
                      <li key={t.id}>
                        <Link
                          href={`/questions?subject=${s.id}&topic=${t.id}`}
                          className="inline-flex min-h-9 items-center gap-1.5 hover:text-omr hover:underline"
                        >
                          {t.name}
                          <span className="text-muted">{bn(t.published)}</span>
                        </Link>
                      </li>
                    ))}
                    {s.topics.length > SHOWN && (
                      <li>
                        <Link
                          href={`/questions?subject=${s.id}`}
                          className="link inline-flex min-h-9 items-center"
                        >
                          আরও {bn(s.topics.length - SHOWN)}টি
                        </Link>
                      </li>
                    )}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl">পরীক্ষা</h2>
          <ul className="mt-3 divide-y divide-omr-line border-y border-omr-line">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/questions?category=${c.id}`}
                  className="flex min-h-13 items-center justify-between gap-4 py-2 hover:text-omr"
                >
                  <span className="font-medium">{c.name}</span>
                  <span className="flex-none text-sm text-muted">{bn(c.published)}টি প্রশ্ন</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
