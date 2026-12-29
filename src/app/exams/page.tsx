import { and, count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteButton } from "@/components/delete-button";
import { ExamSetup } from "@/components/exam-setup";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { pageUser } from "@/lib/auth";
import { listExams, subjectAccuracy } from "@/lib/exams";
import { bn, formatDate, formatScore } from "@/lib/format";
import { readFilters, withQuery, type Params } from "@/lib/params";
import { formTaxonomy, getTaxonomy, locate, withoutEmpty } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "পরীক্ষা" };

export default async function ExamsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const { values, subjectId, topicId, filter } = readFilters(await searchParams);
  const { subject: s, topic: t, category } = values;
  const user = await pageUser(withQuery("/exams", { subject: s, topic: t, category }));

  const [everything, cells, history] = await Promise.all([
    getTaxonomy(),
    db
      .select({
        subjectId: questions.subjectId,
        topicId: questions.topicId,
        categoryId: questions.categoryId,
        total: count(),
      })
      .from(questions)
      .where(and(eq(questions.status, "published"), eq(questions.type, "mcq")))
      .groupBy(questions.subjectId, questions.topicId, questions.categoryId),
    listExams(user.id),
  ]);
  const taxonomy = withoutEmpty(everything);
  const place = locate(taxonomy, subjectId, topicId);
  const accuracy = subjectAccuracy(history);

  return (
    <div className="shell grid gap-12 pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <h1 className="mb-5 text-3xl">পরীক্ষা দিন</h1>
        <ExamSetup
          taxonomy={formTaxonomy(taxonomy)}
          cells={cells}
          initialSubject={place.subject?.id ?? 0}
          initialTopic={(place.subTopic ?? place.topic)?.id ?? 0}
          initialCategory={taxonomy.categories.find((c) => c.id === filter.categoryId)?.id ?? 0}
        />
        {accuracy.length > 0 && (
          <section className="mt-10">
            <h2 className="text-2xl">কোন ক্যাটাগরিতে কেমন</h2>
            <p className="text-sm text-muted">শেষ {bn(history.length)}টি পরীক্ষা থেকে, দুর্বলটি আগে</p>
            <ul className="mt-4 grid gap-4">
              {accuracy.map((a) => (
                <li key={a.subject}>
                  <div className="flex justify-between gap-4">
                    <span className="font-medium">{a.subject}</span>
                    <span className="flex-none text-sm text-muted">
                      {bn(a.answered)}টির মধ্যে {bn(a.correct)}টি ঠিক
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-omr-line" aria-hidden>
                    <div className="h-2 rounded-full bg-ink" style={{ width: `${a.percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section>
        <h2 className="mb-5 text-2xl">আগের পরীক্ষা</h2>
        {history.length === 0 ? (
          <p className="border-y border-omr-line py-6 text-muted">
            এখনো পরীক্ষা দেননি। প্রথম পরীক্ষার পর নম্বর ও ভুলগুলো এখানে থাকবে।
          </p>
        ) : (
          <ul className="divide-y divide-omr-line border-y border-omr-line">
            {history.map((exam) => (
              <li key={exam.id} className="flex flex-wrap items-center gap-x-4 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <Link href={`/exams/${exam.id}`} className="font-semibold hover:text-omr">
                    {exam.title}
                  </Link>
                  <p className="text-sm text-muted">{formatDate(exam.startedAt)}</p>
                </div>
                {exam.submittedAt ? (
                  <p className="text-lg font-bold tabular-nums">
                    {formatScore(exam.score)}
                    <span className="text-sm font-normal text-muted"> / {bn(exam.items.length)}</span>
                  </p>
                ) : (
                  <Link href={`/exams/${exam.id}`} className="link text-sm">
                    চলছে, ফিরে যান
                  </Link>
                )}
                <DeleteButton
                  endpoint={`/api/exams/${exam.id}`}
                  title="পরীক্ষাটি মুছবেন?"
                  detail="এই পরীক্ষার নম্বর ও উত্তরপত্র মুছে যাবে।"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
