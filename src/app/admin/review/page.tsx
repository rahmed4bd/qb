import { EditorProvider } from "@/components/editor-context";
import { Empty, Pagination } from "@/components/question-list";
import { ReviewList } from "@/components/review-list";
import { pageAdmin } from "@/lib/auth";
import { bn } from "@/lib/format";
import { readFilters, type Params } from "@/lib/params";
import { listQuestions } from "@/lib/questions";
import { formTaxonomy, getTaxonomy } from "@/lib/taxonomy";

export default async function ReviewPage({ searchParams }: { searchParams: Promise<Params> }) {
  await pageAdmin("/admin/review");
  const [taxonomy, { rows, total, page, pages, first }] = await Promise.all([
    getTaxonomy(),
    listQuestions({ status: "pending", page: readFilters(await searchParams).filter.page }),
  ]);
  if (total === 0) {
    return (
      <Empty title="যাচাইয়ের জন্য কোনো প্রশ্ন জমা নেই">
        <p>সদস্যরা প্রশ্ন জমা দিলে এখানে আসবে। আপনার নিজের যুক্ত করা প্রশ্ন সরাসরি প্রকাশিত হয়।</p>
      </Empty>
    );
  }
  return (
    <EditorProvider taxonomy={formTaxonomy(taxonomy)} isAdmin>
      <h2 className="mb-4 text-xl">{bn(total)}টি প্রশ্ন যাচাইয়ের অপেক্ষায়</h2>
      <ReviewList rows={rows} first={first} />
      <Pagination page={page} pages={pages} hrefFor={(p) => `/admin/review?page=${p}`} />
    </EditorProvider>
  );
}
