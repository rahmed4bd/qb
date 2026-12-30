import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ReviewButtons } from "@/components/admin-tools";
import { AiExplain } from "@/components/ai-explain";
import { KUBIJNANI_ENABLED } from "@/lib/feature-flags";
import { DeleteButton } from "@/components/delete-button";
import { QuestionItem } from "@/components/question-item";
import { getUser } from "@/lib/auth";
import { papersWith } from "@/lib/papers";
import { canEdit, getQuestion, savedIds } from "@/lib/questions";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
};

const load = cache(async (id: string) => {
  if (!/^\d{1,9}$/.test(id)) return null;
  const [question, user] = await Promise.all([getQuestion(Number(id)), getUser()]);
  if (!question || (question.status !== "published" && !canEdit(user, question))) return null;
  return { question, user };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).id);
  return { title: found ? found.question.text.slice(0, 70) : "প্রশ্ন পাওয়া যায়নি" };
}

export default async function QuestionPage({ params, searchParams }: Props) {
  const found = await load((await params).id);
  if (!found) notFound();
  const { question, user } = found;
  const editable = canEdit(user, question);
  const justSaved = (await searchParams).saved === "1" && editable;
  const [saved, inPapers] = await Promise.all([
    savedIds(user, [question.id]),
    papersWith(question.id),
  ]);

  return (
    <div className="shell max-w-3xl pt-8">
      {justSaved && (
        <p role="status" className="mb-6 rounded-md bg-correct-tint px-4 py-3 font-semibold text-correct">
          {question.status === "pending"
            ? "প্রশ্নটি জমা হয়েছে। অ্যাডমিন যাচাই করলে সবার জন্য প্রকাশিত হবে।"
            : "প্রশ্নটি সেভ হয়েছে।"}
        </p>
      )}
      {question.status === "rejected" && editable && (
        <div className="mb-6 rounded-md bg-wrong-tint px-4 py-3">
          <p className="font-semibold text-wrong">প্রশ্নটি ফেরত এসেছে</p>
          <p>{question.reviewNote || "সম্পাদনা করে সেভ করলে আবার যাচাইয়ে যাবে।"}</p>
        </div>
      )}
      <nav aria-label="ক্যাটাগরি" className="mb-3 flex flex-wrap gap-x-2 text-sm text-muted">
        <Link href={`/questions?subject=${question.subjectId}`} className="text-omr hover:underline">
          {question.subject}
        </Link>
        {question.topicId && (
          <>
            <span aria-hidden>/</span>
            <Link
              href={`/questions?subject=${question.subjectId}&topic=${question.topicId}`}
              className="text-omr hover:underline"
            >
              {question.topic}
            </Link>
          </>
        )}
      </nav>
      <QuestionItem
        key={question.id}
        question={question}
        saved={saved.has(question.id)}
        signedIn={!!user}
        detail
        heading="h1"
      />
      {inPapers.length > 0 && (
        <p className="mt-6 border-t border-omr-line pt-4 text-sm">
          <span className="text-muted">প্রশ্নপত্র: </span>
          {inPapers.map((paper) => (
            <Link key={paper.id} href={`/banks/${paper.id}`} className="link mr-3">
              {paper.title}
            </Link>
          ))}
        </p>
      )}
      {(question.isSample || question.author) && (
        <p className="mt-4 text-sm text-muted">
          {question.isSample
            ? "এটি প্রশ্নব্যাংকের সঙ্গে দেওয়া নমুনা প্রশ্ন।"
            : `প্রশ্নটি যোগ করেছেন ${question.author}।`}
        </p>
      )}
      {editable && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Link href={`/questions/${question.id}/edit`} className="btn btn-line btn-sm">
            <Pencil className="size-4" aria-hidden />
            সম্পাদনা
          </Link>
          {user?.role === "admin" && (
            <ReviewButtons id={question.id} status={question.status} />
          )}
          <DeleteButton
            endpoint={`/api/questions/${question.id}`}
            title="প্রশ্নটি মুছবেন?"
            detail="প্রশ্নটি স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না।"
            redirectTo={`/questions?subject=${question.subjectId}`}
          />
        </div>
      )}
      {KUBIJNANI_ENABLED && user?.role === "admin" && <AiExplain question={question} />}
    </div>
  );
}
