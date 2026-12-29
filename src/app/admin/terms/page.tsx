import { CategoryManager, ExamManager } from "@/components/category-manager";
import { pageAdmin } from "@/lib/auth";
import { getTaxonomy } from "@/lib/taxonomy";

export default async function TermsPage() {
  await pageAdmin("/admin/terms");
  const { subjects, categories } = await getTaxonomy();
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <CategoryManager subjects={subjects} />
      <ExamManager exams={categories} />
    </div>
  );
}
