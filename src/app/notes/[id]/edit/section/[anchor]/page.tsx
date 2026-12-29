import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NoteSectionForm } from "@/components/note-section-form";
import { pageUser } from "@/lib/auth";
import { getNote } from "@/lib/notes";
import { noteStructure } from "@/lib/note-view";

export const metadata: Metadata = { title: "সেকশন সম্পাদনা" };

type Props = { params: Promise<{ id: string; anchor: string }> };

/** উইকিপিডিয়ার [edit]-এর মতো লিংক থেকে আসা এক-সেকশন সম্পাদক */
export default async function EditNoteSectionPage({ params }: Props) {
  const { id, anchor } = await params;
  if (!/^\d{1,9}$/.test(id) || !/^s\d{1,3}$/.test(anchor)) notFound();
  const noteId = Number(id);
  await pageUser(`/notes/${noteId}/edit/section/${anchor}`);

  const note = await getNote(noteId);
  if (!note) notFound();

  const { sections } = noteStructure(note.content);
  const index = Number(anchor.slice(1));
  const section = sections[index];
  if (!section) notFound();

  const heading = section.headingHtml.replace(/<[^>]+>/g, "").trim();

  return (
    <div className="shell max-w-4xl pt-8">
      <h1 className="mb-6 text-3xl">সেকশন সম্পাদনা</h1>
      <NoteSectionForm
        noteId={note.id}
        noteTitle={note.title}
        anchor={anchor}
        heading={heading}
        initialContent={section.body.trim()}
      />
    </div>
  );
}
