import type { Metadata, Viewport } from "next";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { BuilderBar, BuilderList, BuilderProvider } from "@/components/builder-shell";
import { BrowseSidebar } from "@/components/browse-sidebar";
import { Empty, Pagination } from "@/components/question-list";
import { getUser } from "@/lib/auth";
import { bankFacets, yearFacets } from "@/lib/browse";
import { bn } from "@/lib/format";
import { readFilters, withQuery, type FilterValues, type Params } from "@/lib/params";
import { listQuestions } from "@/lib/questions";
import { savedIds } from "@/lib/questions";
import { getTaxonomy, locate, withoutEmpty } from "@/lib/taxonomy";

/**
 * qb প্রশ্নপত্র নির্মাতা (কোশ্চেন বিল্ডার)। ছোট পর্দাতেও ডেস্কটপ-লেআউট
 * (width=1280 ভিউপোর্ট) — প্রয়োজনে ব্রাউজার নিজেই জুম-আউট করে ফিট করায়।
 */
export const viewport: Viewport = { width: 1280 };
export const metadata: Metadata = {
  title: "প্রশ্নপত্র নির্মাতা",
  description: "e-Question Builder • বিসিএস ও সকল পরীক্ষার স্মার্ট প্রশ্নব্যাংক",
};
export const dynamic = "force-dynamic";

const PER_PAGE = 15;

type Props = { searchParams: Promise<Params> };

export default async function BuilderPage({ searchParams }: Props) {
  const { values, filter, subjectId, topicId } = readFilters(await searchParams);
  const [user, taxonomyAll, banks, years] = await Promise.all([
    getUser(),
    getTaxonomy(),
    bankFacets(),
    yearFacets(),
  ]);
  const taxonomy = user?.role === "admin" ? taxonomyAll : withoutEmpty(taxonomyAll);
  const place = locate(taxonomy, subjectId, topicId);
  const { subject, topic, subTopic } = place;
  const deepest = subTopic ?? topic;

  const result = await listQuestions({
    ...filter,
    order: filter.order ?? "book",
    status: "published",
    subjectId: subject?.id,
    topicId: deepest?.id,
    per: PER_PAGE,
  });
  const saved = user ? await savedIds(user, result.rows.map((r) => r.id)) : new Set<number>();

  const current: FilterValues = {
    ...values,
    subject: subject ? String(subject.id) : "",
    topic: deepest ? String(deepest.id) : "",
    status: "",
  };

  /** নাম দেখে চাকরি-পরীক্ষা বনাম বিশ্ববিদ্যালয় ভাগ — নতুন ব্যাংক যোগ হলে নিজে-ই ঠিক দলে যাবে */
  const uniRe = /বিশ্ববিদ্যালয়|ঢাবি|ভর্তি|অ্যাডমিশন|গুচ্ছ/;
  const jobBanks = banks.filter((b) => !uniRe.test(b.bank));
  const uniBanks = banks.filter((b) => uniRe.test(b.bank));

  return (
    <BuilderProvider>
      <div className="shell max-w-none pb-44 pt-6">
        <div className="mb-5 rounded-xl border border-omr-line bg-omr-tint p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold">qb প্রশ্নপত্র নির্মাতা</h1>
              <p className="text-sm text-muted">e-Question Builder • বিসিএস ও সকল পরীক্ষার স্মার্ট প্রশ্নব্যাংক</p>
            </div>
            <div className="ml-auto flex items-center gap-2 text-sm">
              <Sparkles className="size-4 text-omr" aria-hidden />
              <span className="font-semibold text-omr">কিউবিজ্ঞানী</span>
              <span className="text-muted">সহকারী সব AI-উত্তরে সই দেয়</span>
            </div>
          </div>
          <p className="mt-2 text-sm text-muted">
            মাত্র কয়েক সেকেন্ডে বিসিএস, ব্যাংক, বিশ্ববিদ্যালয় ও স্কুল-পরীক্ষার সম্পূর্ণ প্রশ্নপত্র ও OMR শিট তৈরি করুন —
            প্রশ্ন বাছাই করে <strong className="text-omr">প্রশ্নপত্র তৈরি করুন</strong> চাপুন।
          </p>
        </div>

        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-6">
          <aside className="lg:block">
            <div className="mb-4 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:pb-4">
              <BrowseSidebar
                path="/builder"
                values={current}
                banks={jobBanks}
                years={years}
                subjects={taxonomy.subjects}
                place={place}
                extraBanks={uniBanks.length ? [{ title: "বিশ্ববিদ্যালয় খুঁজুন", banks: uniBanks }] : []}
              />
            </div>
          </aside>

          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <p className="font-semibold">
                মোট {bn(result.first)}–{bn(Math.min(result.page * PER_PAGE, result.total))} প্রশ্ন
                <span className="text-muted"> (ফিল্টার অনুযায়ী {bn(result.total)})</span>
              </p>
              <Link href="/builder" className="link text-sm">
                বাছাই মুছুন
              </Link>
            </div>

            {result.total === 0 ? (
              <Empty title="কোনো প্রশ্ন পাওয়া যায়নি">
                <p>বাছাই কমিয়ে দেখুন — বাম পাশের ফিল্টার বদলে আবার চেষ্টা করুন।</p>
              </Empty>
            ) : (
              <>
                <BuilderList rows={result.rows} saved={saved} signedIn={!!user} />
                <Pagination
                  page={result.page}
                  pages={result.pages}
                  hrefFor={(page) => withQuery("/builder", current, page)}
                />
              </>
            )}
          </div>
        </div>
      </div>
      <BuilderBar />
    </BuilderProvider>
  );
}
