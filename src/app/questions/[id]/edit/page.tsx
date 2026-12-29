import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuestionForm } from "@/components/question-form";
import { pageUser } from "@/lib/auth";
import { canEdit, getQuestion } from "@/lib/questions";
import { formTaxonomy, getTaxonomy } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "প্রশ্ন সম্পাদনা" };

export default async function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const user = await pageUser(`/questions/${id}/edit`);
  const [question, taxonomy] = await Promise.all([
    getQuestion(Number(id)),
    getTaxonomy(),
  ]);
  if (!question || !canEdit(user, question)) notFound();
  return (
    <div className="shell max-w-3xl pt-8">
      <h1 className="mb-6 text-3xl">প্রশ্ন সম্পাদনা</h1>
      <QuestionForm
        question={question}
        taxonomy={formTaxonomy(taxonomy)}
        isAdmin={user.role === "admin"}
      />
    </div>
  );
}
