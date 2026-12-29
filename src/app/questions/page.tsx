import { Plus } from "lucide-react";
import { BookOpen, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BankTabs } from "@/components/bank-tabs";
import { CategoryNav } from "@/components/category-nav";
import { FilterBar } from "@/components/filter-bar";
import { Empty, Pagination, QuestionList } from "@/components/question-list";
import { getUser } from "@/lib/auth";
import { bn } from "@/lib/format";
import { getNoteFor, noteExcerpt } from "@/lib/notes";
import { readFilters, withQuery, type FilterValues, type Params } from "@/lib/params";
import { listQuestions } from "@/lib/questions";
import { formTaxonomy, getTaxonomy, locate, withoutEmpty } from "@/lib/taxonomy";

type Props = { searchParams: Promise<Params> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { subjectId, topicId } = readFilters(await searchParams);
  const { subject, topic, subTopic } = locate(await getTaxonomy(), subjectId, topicId);
  const name = (subTopic ?? topic ?? subject)?.name;
  return { title: name ? `${name}, প্রশ্নব্যাংক` : "প্রশ্নব্যাংক" };
}

export default async function QuestionsPage({ searchParams }: Props) {
  const { values, filter, subjectId, topicId } = readFilters(await searchParams);
  const [user, everything] = await Promise.all([getUser(), getTaxonomy()]);
  // সদ্য তৈরি খালি সাব-ক্যাটাগরি শুধু অ্যাডমিন দেখেন
  const taxonomy = user?.role === "admin" ? everything : withoutEmpty(everything);
  const place = locate(taxonomy, subjectId, topicId);
  const { subject, topic, subTopic } = place;
  const deepest = subTopic ?? topic;

  const result = await listQuestions({
    ...filter,
    order: "book",
    status: "published",
    subjectId: subject?.id,
    topicId: deepest?.id,
  });

  const note = await getNoteFor(subject?.id, deepest?.id);

  const current: FilterValues = {
    ...values,
    subject: subject ? String(subject.id) : "",
    topic: deepest ? String(deepest.id) : "",
    status: "",
    order: "",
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

  return (
    <div className="shell pt-6">
      <BankTabs current="/questions" />
      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
      <aside className="hidden lg:block">
        <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto pb-4">
          <h2 className="mb-2 px-2 text-lg">ক্যাটাগরি</h2>
          <CategoryNav
            subjects={taxonomy.subjects}
            place={place}
            showCounts={!category && !current.type && !current.level}
            hrefFor={(subjectId, topicId) =>
              withQuery("/questions", {
                ...current,
                q: "",
                subject: subjectId ? String(subjectId) : "",
                topic: topicId ? String(topicId) : "",
              })
            }
          />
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

        <FilterBar action="/questions" values={current} taxonomy={formTaxonomy(taxonomy)} />

        <div className="mb-4 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="font-semibold">{bn(result.total)}টি প্রশ্ন</p>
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
            <QuestionList
              rows={result.rows}
              first={result.first}
              user={user}
              groupBy={
                subTopic ? [] : topic ? ["subTopic"] : subject ? ["topic"] : ["subject", "topic"]
              }
            />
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
