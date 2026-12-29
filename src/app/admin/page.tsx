import { Plus } from "lucide-react";
import Link from "next/link";
import { EditorProvider } from "@/components/editor-context";
import { FilterBar } from "@/components/filter-bar";
import { ManageList } from "@/components/manage-list";
import { Empty, Pagination } from "@/components/question-list";
import { pageAdmin } from "@/lib/auth";
import { paperChoices } from "@/lib/papers";
import { bn } from "@/lib/format";
import { readFilters, withQuery, type FilterValues, type Params } from "@/lib/params";
import { listQuestions } from "@/lib/questions";
import { formTaxonomy, getTaxonomy, locate } from "@/lib/taxonomy";

export default async function ManagePage({ searchParams }: { searchParams: Promise<Params> }) {
  await pageAdmin("/admin");
  const { values, filter, subjectId, topicId } = readFilters(await searchParams);
  const [taxonomy, papers] = await Promise.all([getTaxonomy(), paperChoices()]);
  const { subject, topic, subTopic } = locate(taxonomy, subjectId, topicId);
  const deepest = subTopic ?? topic;
  const unplaced = values.topic === "none";

  const result = await listQuestions({
    ...filter,
    order: filter.order ?? "book",
    subjectId: subject?.id,
    topicId: unplaced ? "none" : deepest?.id,
  });
  const current: FilterValues = {
    ...values,
    subject: subject ? String(subject.id) : "",
    topic: unplaced ? "none" : deepest ? String(deepest.id) : "",
  };
  const { subject: s, category } = current;
  const target = { subject: s, topic: unplaced ? "" : current.topic, category };
  const options = formTaxonomy(taxonomy);

  return (
    <EditorProvider taxonomy={options} isAdmin>
      <div className="mb-6 flex flex-wrap items-center gap-2 sm:gap-3">
        <h2 className="mr-auto text-xl max-sm:sr-only">প্রশ্ন সম্পাদনা ও যুক্ত করা</h2>
        <Link href={withQuery("/questions/new", target)} className="btn btn-primary max-sm:px-3">
          <Plus className="size-5" aria-hidden />
          প্রশ্ন যুক্ত করুন
        </Link>
        <Link href={withQuery("/admin/import", target)} className="btn btn-line max-sm:px-3">
          একসঙ্গে অনেক প্রশ্ন
        </Link>
      </div>
      <FilterBar action="/admin" values={current} taxonomy={options} manage />
      <div className="mb-2 mt-6 flex flex-wrap items-center gap-x-5">
        <p className="font-semibold">{bn(result.total)}টি প্রশ্ন</p>
        {Object.values(current).some(Boolean) && (
          <Link href="/admin" className="link text-sm">
            বাছাই মুছুন
          </Link>
        )}
      </div>
      {result.total === 0 ? (
        <Empty title="এই বাছাইয়ে কোনো প্রশ্ন নেই">
          <p>ওপরের বাছাই কমিয়ে দেখুন, অথবা এখানে নতুন প্রশ্ন যুক্ত করুন।</p>
        </Empty>
      ) : (
        <>
          <ManageList rows={result.rows} first={result.first} papers={papers} />
          <Pagination
            page={result.page}
            pages={result.pages}
            hrefFor={(page) => withQuery("/admin", current, page)}
          />
        </>
      )}
    </EditorProvider>
  );
}
