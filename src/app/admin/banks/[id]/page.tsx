import { Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaperForm, PaperItems } from "@/components/paper-admin";
import { pageAdmin } from "@/lib/auth";
import { getPaper, listPapers } from "@/lib/papers";
import { getTaxonomy } from "@/lib/taxonomy";

export default async function EditPaperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  await pageAdmin(`/admin/banks/${id}`);
  const [found, papers, { categories }] = await Promise.all([
    getPaper(Number(id), true),
    listPapers(true),
    getTaxonomy(),
  ]);
  if (!found) notFound();
  const { paper, sections } = found;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl">{paper.title}</h2>
        <Link href={`/banks/${paper.id}`} className="btn btn-line btn-sm">
          প্রশ্নপত্রটি দেখুন
        </Link>
        <Link href={`/admin/import?paper=${paper.id}`} className="btn btn-primary btn-sm">
          <Plus className="size-4" aria-hidden />
          প্রশ্ন যোগ করুন
        </Link>
      </div>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          {sections.length === 0 ? (
            <p className="text-muted">
              এখনো প্রশ্ন নেই। ‘প্রশ্ন যোগ করুন’ চেপে লেখা পেস্ট করুন, অথবা অ্যাডমিনের ‘প্রশ্ন’ অংশে
              প্রশ্ন বাছাই করে এই প্রশ্নপত্রে যুক্ত করুন।
            </p>
          ) : (
            <PaperItems
              paperId={paper.id}
              sections={sections.map((s) => ({
                name: s.name,
                items: s.items.map(({ question: q }) => ({
                  id: q.id,
                  text: q.text,
                  status: q.status,
                })),
              }))}
            />
          )}
        </section>
        <section>
          <h3 className="mb-3 text-lg">প্রশ্নপত্রের তথ্য</h3>
          <PaperForm
            key={paper.id}
            paper={paper}
            banks={[...new Set(papers.map((p) => p.bank))]}
            exams={categories}
          />
        </section>
      </div>
    </>
  );
}
