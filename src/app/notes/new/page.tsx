import type { Metadata } from "next";
import { NoteForm, type FormSubject } from "@/components/note-form";
import { pageAdmin } from "@/lib/auth";
import { readFilters, type Params } from "@/lib/params";
import { formTaxonomy, getTaxonomy } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "নতুন নোট" };

export default async function NewNotePage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  await pageAdmin("/notes/new");
  const { subjectId, topicId } = readFilters(await searchParams);
  const taxonomy = formTaxonomy(await getTaxonomy());

  const subjects: FormSubject[] = taxonomy.subjects.map((s) => ({
    id: s.id,
    name: s.name,
    topics: s.topics.flatMap((t) => [
      { id: t.id, name: t.name },
      ...t.children.map((c) => ({ id: c.id, name: `${t.name} › ${c.name}` })),
    ]),
  }));

  return (
    <div className="shell max-w-4xl pt-8">
      <h1 className="mb-6 text-3xl">নতুন অধ্যায়-নোট</h1>
      <NoteForm
        subjects={subjects}
        initial={{
          subjectId: subjectId ?? 0,
          topicId: topicId ?? 0,
          title: "",
          content: "",
          published: true,
        }}
      />
    </div>
  );
}
