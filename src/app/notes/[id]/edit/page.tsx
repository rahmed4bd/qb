import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NoteForm, type FormSubject } from "@/components/note-form";
import { pageAdmin } from "@/lib/auth";
import { getNote } from "@/lib/notes";
import { formTaxonomy, getTaxonomy } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "নোট সম্পাদনা" };

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  await pageAdmin(`/notes/${id}/edit`);
  const [note, taxonomy] = await Promise.all([getNote(Number(id)), getTaxonomy()]);
  if (!note) notFound();

  const subjects: FormSubject[] = formTaxonomy(taxonomy).subjects.map((s) => ({
    id: s.id,
    name: s.name,
    topics: s.topics.flatMap((t) => [
      { id: t.id, name: t.name },
      ...t.children.map((c) => ({ id: c.id, name: `${t.name} › ${c.name}` })),
    ]),
  }));

  return (
    <div className="shell max-w-4xl pt-8">
      <h1 className="mb-6 text-3xl">নোট সম্পাদনা</h1>
      <NoteForm
        subjects={subjects}
        noteId={note.id}
        initial={{
          subjectId: note.subjectId,
          topicId: note.topicId ?? 0,
          title: note.title,
          content: note.content,
          published: note.published,
        }}
      />
    </div>
  );
}
