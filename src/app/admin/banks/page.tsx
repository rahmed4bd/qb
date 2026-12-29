import Link from "next/link";
import { DeleteButton } from "@/components/delete-button";
import { PaperForm } from "@/components/paper-admin";
import { pageAdmin } from "@/lib/auth";
import { bn } from "@/lib/format";
import { listPapers } from "@/lib/papers";
import { getTaxonomy } from "@/lib/taxonomy";

export default async function AdminBanksPage() {
  await pageAdmin("/admin/banks");
  const [papers, { categories }] = await Promise.all([listPapers(true), getTaxonomy()]);
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section>
        <h2 className="text-xl">প্রশ্নপত্রগুলো</h2>
        {papers.length === 0 ? (
          <p className="mt-3 text-muted">এখনো কোনো প্রশ্নপত্র নেই।</p>
        ) : (
          <ul className="mt-3 divide-y divide-omr-line border-y border-omr-line">
            {papers.map((p) => (
              <li key={p.id} className="py-3">
                <Link href={`/banks/${p.id}`} className="font-semibold hover:text-omr">
                  {p.title}
                </Link>
                <p className="text-sm text-muted">
                  {p.bank}, MCQ {bn(p.mcq)}টি, লিখিত {bn(p.written)}টি
                </p>
                <div className="mt-1 flex gap-1">
                  <Link
                    href={`/admin/banks/${p.id}`}
                    className="btn btn-sm -ml-3 text-omr hover:bg-omr-tint"
                  >
                    সম্পাদনা
                  </Link>
                  <DeleteButton
                    endpoint={`/api/admin/papers/${p.id}`}
                    title={`‘${p.title}’ মুছবেন?`}
                    detail="শুধু প্রশ্নপত্রটি মুছবে। এর প্রশ্নগুলো প্রশ্নব্যাংকে থেকে যাবে।"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-xl">নতুন প্রশ্নপত্র</h2>
        <PaperForm banks={[...new Set(papers.map((p) => p.bank))]} exams={categories} />
      </section>
    </div>
  );
}
