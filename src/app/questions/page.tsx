import { Plus } from "lucide-react";
import { BookOpen, Filter, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BankTabs } from "@/components/bank-tabs";
import { BrowseSidebar } from "@/components/browse-sidebar";
import { Empty, Pagination, QuestionList } from "@/components/question-list";
import { getUser } from "@/lib/auth";
import { bankFacets, yearFacets } from "@/lib/browse";
import { bn } from "@/lib/format";
import { getNoteFor, noteExcerpt } from "@/lib/notes";
import { readFilters, withQuery, type FilterValues, type Params } from "@/lib/params";
import { listQuestions } from "@/lib/questions";
import { getTaxonomy, locate, withoutEmpty } from "@/lib/taxonomy";

/** পাবলিক প্রশ্ন-ব্রাউজার: এক পৃষ্ঠায় ১৫টি প্রশ্ন, বাম-পাশে ফিল্টার-প্যানেল */
const PER_PAGE_BROWSE = 15;

type Props = { searchParams: Promise<Params> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { subjectId, topicId } = readFilters(await searchParams);
  const { subject, topic, subTopic } = locate(await getTaxonomy(), subjectId, topicId);
  const name = (subTopic ?? topic ?? subject)?.name;
  return { title: name ? `${name}, প্রশ্নব্যাংক` : "প্রশ্নব্যাংক" };
}

export default async function QuestionsPage({ searchParams }: Props) {
  const { values, filter, subjectId, topicId } = readFilters(await searchParams);
  const [user, everything, banks, years] = await Promise.all([
    getUser(),
    getTaxonomy(),
    bankFacets(),
    yearFacets(),
  ]);
  // সদ্য তৈরি খালি সাব-ক্যাটাগরি শুধু অ্যাডমিন দেখেন
  const taxonomy = user?.role === "admin" ? everything : withoutEmpty(everything);
  const place = locate(taxonomy, subjectId, topicId);
  const { subject, topic, subTopic } = place;
  const deepest = subTopic ?? topic;

  const [result, note] = await Promise.all([
    listQuestions({
      ...filter,
      order: filter.order ?? "book",
      status: "published",
      subjectId: subject?.id,
      topicId: deepest?.id,
      per: PER_PAGE_BROWSE,
    }),
    getNoteFor(subject?.id, deepest?.id),
  ]);

  const current: FilterValues = {
    ...values,
    subject: subject ? String(subject.id) : "",
    topic: deepest ? String(deepest.id) : "",
    status: "",
  };
  const { subject: s, topic: t, category } = current;
  const filtered = Object.values(current).some(Boolean);
  const trail = [
    { name: "সব প্রশ্ন", href: "/questions" },
    subject && topic && { name: subject.name, href: withQuery("/questions", { subject: s }) },
    subject &&
      topic &&
      subTopic && {
        name: topic.name,
        href: withQuery("/questions", { subject: s, topic: String(topic.id) }),
      },
  ].filter((x) => !!x);

  const sidebar = (
    <BrowseSidebar
      path="/questions"
      values={current}
      banks={banks}
      years={years}
      subjects={taxonomy.subjects}
      place={place}
    />
  );

  return (
    <div className="shell pt-6">
      <BankTabs current="/questions" />
      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto pb-4">
            {sidebar}
          </div>
        </aside>

        <div className="min-w-0">
          {subject && (
            <nav aria-label="এখন যেখানে আছেন" className="mb-1 flex flex-wrap gap-x-2 text-sm">
              {trail.map((item, i) => (
                <span key={item.href} className="flex gap-x-2">
                  {i > 0 && (
                    <span className="text-muted" aria-hidden>
                      /
                    </span>
                  )}
                  <Link href={item.href} className="text-omr hover:underline">
                    {item.name}
                  </Link>
                </span>
              ))}
            </nav>
          )}
          <h1 className="mb-5 text-3xl">{(deepest ?? subject)?.name ?? "সব প্রশ্ন"}</h1>

          {/* মোবাইলে ফিল্টার-প্যানেল ভাঁজ করা থাকে */}
          <details className="mb-4 rounded-lg border border-omr-line lg:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm font-semibold text-omr">
              <Filter className="size-4" aria-hidden />
              ফিল্টার দেখুন
            </summary>
            <div className="p-2">{sidebar}</div>
          </details>

          {note && (
            <div className="mb-6 flex flex-col gap-4 rounded-lg border border-omr-line bg-omr-tint p-4 sm:flex-row sm:p-5">
              <BookOpen className="size-8 shrink-0 text-omr" aria-hidden />
              <div className="min-w-0">
                <h2 className="text-lg">{note.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{noteExcerpt(note.content)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/notes/${note.id}`} className="btn btn-line btn-sm">
                    নোট পড়ুন
                  </Link>
                  {user?.role === "admin" && (
                    <Link href={`/notes/${note.id}/edit`} className="btn btn-line btn-sm">
                      <Pencil className="size-4" aria-hidden />
                      সম্পাদনা
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
          {!note && user?.role === "admin" && subject && (
            <Link
              href={withQuery("/notes/new", {
                subject: String(subject.id),
                topic: String(deepest?.id ?? ""),
              })}
              className="link text-sm"
            >
              এই অধ্যায়ে নোট যুক্ত করুন
            </Link>
          )}

          <div className="mb-4 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <p className="font-semibold">
              <span className="rounded-full border border-omr-line bg-omr-tint px-2.5 py-0.5 text-omr">
                {bn(result.total)}
              </span>{" "}
              টি প্রশ্ন
            </p>
            {filtered && (
              <Link href="/questions" className="link text-sm">
                বাছাই মুছুন
              </Link>
            )}
            {result.total > 0 && (
              <Link
                href={withQuery("/exams", { subject: s, topic: t, category })}
                className="link text-sm"
              >
                এগুলো থেকে পরীক্ষা দিন
              </Link>
            )}
            <Link
              href={withQuery("/questions/new", { subject: s, topic: t, category })}
              className="btn btn-line btn-sm sm:ml-auto"
            >
              <Plus className="size-4" aria-hidden />
              প্রশ্ন যুক্ত করুন
            </Link>
          </div>

          {result.total === 0 ? (
            <Empty title="কোনো প্রশ্ন পাওয়া যায়নি">
              <p>
                {values.q
                  ? "বানান মিলিয়ে দেখুন, ছোট শব্দ দিয়ে খুঁজুন, অথবা বাছাই কমিয়ে দিন।"
                  : "এই বাছাইয়ে এখনো প্রশ্ন নেই। বাছাই কমিয়ে দেখুন, অথবা প্রথম প্রশ্নটি আপনিই যুক্ত করুন।"}
              </p>
            </Empty>
          ) : (
            <>
              <QuestionList rows={result.rows} first={result.first} user={user} groupBy={[]} />
              <Pagination
                page={result.page}
                pages={result.pages}
                hrefFor={(page) => withQuery("/questions", current, page)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
