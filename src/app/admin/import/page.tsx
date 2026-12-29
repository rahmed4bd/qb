import { desc } from "drizzle-orm";
import { Download } from "lucide-react";
import { PasteImport, SourceConnector, SourceRow } from "@/components/import-tools";
import { db } from "@/db";
import { sources } from "@/db/schema";
import { pageAdmin } from "@/lib/auth";
import { NO_CATEGORY } from "@/lib/category";
import { paperChoices } from "@/lib/papers";
import { readFilters, type Params } from "@/lib/params";
import { formTaxonomy, getTaxonomy, locate } from "@/lib/taxonomy";

const SAMPLE = `১। ‘সত্য > সইত্য’ কোন ধরনের ধ্বনি পরিবর্তন? [সমন্বিত ৮ ব্যাংক, অফিসার (সাধারণ), বাংলা: ২০২৬]
ক) সমীভবন
খ) বিষমীভবন
গ) সম্প্রকর্ষ
ঘ) অপিনিহিতি
উত্তর: ঘ
ব্যাখ্যা: যুক্ত ব্যঞ্জনধ্বনির আগে ‘ই’ উচ্চারিত হয়েছে।
বাংলা ভাষা ও সাহিত্য / ধ্বনি পরিবর্তন / অপিনিহিতি

২। কোষ কাকে বলে?
উত্তর: জীবদেহের গঠন ও কাজের একককে কোষ বলে।`;

export default async function ImportPage({ searchParams }: { searchParams: Promise<Params> }) {
  await pageAdmin("/admin/import");
  const params = await searchParams;
  const { subjectId, topicId, filter } = readFilters(params);
  const [taxonomy, papers, linked] = await Promise.all([
    getTaxonomy(),
    paperChoices(),
    db.select().from(sources).orderBy(desc(sources.id)),
  ]);
  const { subject, topic, subTopic } = locate(taxonomy, subjectId, topicId);
  const options = formTaxonomy(taxonomy);
  const paper = papers.find((p) => String(p.id) === params.paper);

  return (
    <div className="grid gap-x-12 gap-y-14 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid content-start gap-14">
        <section>
          <h2 className="mb-5 text-xl">একসঙ্গে অনেক প্রশ্ন যুক্ত করুন</h2>
          <PasteImport
            key={paper?.id ?? 0}
            taxonomy={options}
            papers={papers}
            initial={{
              place: {
                ...NO_CATEGORY,
                subjectId: subject?.id ?? 0,
                topicId: topic?.id ?? 0,
                subTopicId: subTopic?.id ?? 0,
              },
              categoryId: filter.categoryId ?? paper?.categoryId ?? 0,
              paperId: paper?.id ?? 0,
              section: "",
            }}
          />
        </section>

        <section>
          <h2 className="text-xl">Google Sheet বা Doc যুক্ত করুন</h2>
          <p className="mb-5 mt-1 text-muted">
            একবার যুক্ত করলে ফাইলে নতুন প্রশ্ন লিখে এখান থেকে ‘নতুন প্রশ্ন আনুন’ চাপলেই চলে আসবে।
          </p>
          {linked.length > 0 && (
            <ul className="mb-6 divide-y divide-omr-line border-y border-omr-line">
              {linked.map((source) => (
                <SourceRow key={source.id} source={source} />
              ))}
            </ul>
          )}
          <SourceConnector taxonomy={options} />
        </section>
      </div>

      <aside className="grid content-start gap-8 text-sm">
        <section>
          <h2 className="text-lg">যেভাবে লিখবেন</h2>
          <pre className="mt-2 whitespace-pre-wrap rounded-md bg-omr-tint p-4 font-serif leading-relaxed">
            {SAMPLE}
          </pre>
          <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-muted">
            <li>একটি প্রশ্ন শেষ হলে একটি লাইন ফাঁকা রাখুন।</li>
            <li>অপশন এক লাইনে বা আলাদা লাইনে, ক) বা (ক) বা a), সবই চলবে।</li>
            <li>[ ] বন্ধনী, ব্যাখ্যা আর ক্যাটাগরির লাইন না দিলেও হবে।</li>
          </ul>
        </section>
        <section>
          <h2 className="text-lg">ব্যাকআপ</h2>
          <p className="mb-3 mt-1 text-muted">
            সব প্রশ্ন একটি ফাইলে নামিয়ে রাখুন। দরকার হলে ফাইলটি এখানেই আবার দেওয়া যায়।
          </p>
          <a href="/api/admin/export" download className="btn btn-line btn-sm">
            <Download className="size-4" aria-hidden />
            সব প্রশ্ন নামান
          </a>
        </section>
      </aside>
    </div>
  );
}
