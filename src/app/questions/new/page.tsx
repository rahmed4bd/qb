import type { Metadata } from "next";
import Link from "next/link";
import { QuestionForm } from "@/components/question-form";
import { pageUser } from "@/lib/auth";
import { NO_CATEGORY } from "@/lib/category";
import { readFilters, withQuery, type Params } from "@/lib/params";
import { formTaxonomy, getTaxonomy, locate } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "প্রশ্ন যুক্ত করুন" };

export default async function NewQuestionPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const { values, subjectId, topicId, filter } = readFilters(await searchParams);
  const { subject: s, topic: t, category } = values;
  const user = await pageUser(withQuery("/questions/new", { subject: s, topic: t, category }));
  const taxonomy = await getTaxonomy();
  const { subject, topic, subTopic } = locate(taxonomy, subjectId, topicId);
  const isAdmin = user.role === "admin";
  return (
    <div className="shell max-w-3xl pt-8">
      <h1 className="text-3xl">প্রশ্ন যুক্ত করুন</h1>
      <p className="mb-6 mt-1 text-muted">
        {isAdmin ? (
          <>
            একসঙ্গে অনেক প্রশ্ন থাকলে{" "}
            <Link
              href={withQuery("/admin/import", { subject: s, topic: t, category })}
              className="link"
            >
              লেখা পেস্ট করে যুক্ত করুন
            </Link>
          </>
        ) : (
          "আপনার জানা একটি প্রশ্ন লিখুন, সঙ্গে সঠিক উত্তর।"
        )}
      </p>
      <QuestionForm
        taxonomy={formTaxonomy(taxonomy)}
        isAdmin={isAdmin}
        initialPlace={{
          ...NO_CATEGORY,
          subjectId: subject?.id ?? 0,
          topicId: topic?.id ?? 0,
          subTopicId: subTopic?.id ?? 0,
        }}
        initialCategoryId={filter.categoryId}
      />
    </div>
  );
}
