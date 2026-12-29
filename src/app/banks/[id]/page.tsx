import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EditorProvider } from "@/components/editor-context";
import { PaperExamButton } from "@/components/paper-exam-button";
import { QuestionItem } from "@/components/question-item";
import { getUser } from "@/lib/auth";
import { LETTERS, bn } from "@/lib/format";
import { getPaper } from "@/lib/papers";
import { canEdit, savedIds } from "@/lib/questions";
import { formTaxonomy, getTaxonomy } from "@/lib/taxonomy";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  if (!/^\d{1,9}$/.test(id)) return null;
  const user = await getUser();
  const found = await getPaper(Number(id), user?.role === "admin");
  return found && { ...found, user };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).id);
  return { title: found ? found.paper.title : "প্রশ্নপত্র পাওয়া যায়নি" };
}

export default async function PaperPage({ params }: Props) {
  const found = await load((await params).id);
  if (!found) notFound();
  const { paper, sections, user } = found;
  const isAdmin = user?.role === "admin";
  const all = sections.flatMap((s) => s.items);
  if (all.length === 0 && !isAdmin) notFound();
  const saved = await savedIds(
    user,
    all.map((i) => i.question.id),
  );
  const mcqCount = all.filter(
    (i) => i.question.type === "mcq" && i.question.status === "published",
  ).length;
  const keys = sections
    .map((s) => ({ name: s.name, answers: s.items.filter((i) => i.question.type === "mcq") }))
    .filter((s) => s.answers.length > 0);

  const body = (
    <>
      {sections.map((section, s) => (
        <section key={section.name} id={`part-${s + 1}`} className="mt-10">
          <h2 className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-md bg-omr-tint px-4 py-2 text-xl">
            {section.name || "প্রশ্ন"}
            <span className="text-sm font-normal text-muted">
              {bn(section.items.length)}টি প্রশ্ন, নম্বর{" "}
              {bn(section.items.reduce((sum, i) => sum + i.marks, 0))}
            </span>
          </h2>
          <ol className="divide-y divide-omr-line border-b border-omr-line">
            {section.items.map(({ question, marks }, i) => (
              <li key={question.id} className="py-5">
                {question.type === "written" && (
                  <p className="mb-1 text-right text-sm font-semibold text-muted">
                    নম্বর {bn(marks)}
                  </p>
                )}
                <QuestionItem
                  question={question}
                  number={i + 1}
                  saved={saved.has(question.id)}
                  signedIn={!!user}
                  editable={canEdit(user, question)}
                />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );

  return (
    <div className="shell max-w-4xl pt-6">
      <nav aria-label="এখন যেখানে আছেন" className="mb-1 flex flex-wrap gap-x-2 text-sm">
        <Link href="/banks" className="text-omr hover:underline">
          প্রশ্নব্যাংক
        </Link>
        <span className="text-muted" aria-hidden>
          /
        </span>
        <span className="text-muted">{paper.bank}</span>
      </nav>
      <h1 className="text-3xl">{paper.title}</h1>
      {paper.instructions && (
        <p className="mt-2 whitespace-pre-line text-muted">{paper.instructions}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {mcqCount > 0 && (
          <PaperExamButton
            paperId={paper.id}
            signedIn={!!user}
            label={`পরীক্ষা দিন (MCQ ${bn(mcqCount)}টি, ${bn(paper.minutes)} মিনিট)`}
          />
        )}
        {isAdmin && (
          <Link href={`/admin/banks/${paper.id}`} className="btn btn-line">
            <Pencil className="size-4" aria-hidden />
            প্রশ্নপত্র সম্পাদনা
          </Link>
        )}
      </div>
      {sections.length > 1 && (
        <nav aria-label="প্রশ্নপত্রের অংশ" className="mt-4 flex flex-wrap gap-x-5 text-sm">
          {sections.map((section, s) => (
            <a key={section.name} href={`#part-${s + 1}`} className="link py-2">
              {section.name || "প্রশ্ন"}
            </a>
          ))}
        </nav>
      )}

      {keys.length > 0 && (
        <details className="mt-3 rounded-md border border-omr-mark px-4">
          <summary className="py-3 font-semibold">একনজরে উত্তরমালা (MCQ)</summary>
          {keys.map((key) => (
            <div key={key.name} className="border-t border-omr-line py-3">
              <h2 className="text-base">{key.name}</h2>
              <ol className="mt-2 grid grid-cols-5 gap-y-2 text-sm sm:grid-cols-10">
                {key.answers.map(({ question }, i) => (
                  <li key={question.id} className="flex items-center gap-1.5">
                    <span className="w-6 text-right font-semibold tabular-nums">{bn(i + 1)}.</span>
                    <span className="bubble bubble-sm" data-state="filled">
                      {LETTERS[question.correctIndex ?? 0]}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </details>
      )}

      {all.length === 0 && (
        <p className="mt-8 text-muted">এই প্রশ্নপত্রে এখনো প্রশ্ন নেই।</p>
      )}
      {user ? (
        <EditorProvider taxonomy={formTaxonomy(await getTaxonomy())} isAdmin={isAdmin}>
          {body}
        </EditorProvider>
      ) : (
        body
      )}
    </div>
  );
}
