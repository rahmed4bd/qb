import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Clock3 } from "lucide-react";
import { formatDate, bn } from "@/lib/format";
import { listPublishedNotes, noteExcerpt, noteWords } from "@/lib/notes";
import { NotebookLmButton } from "@/components/notebook-lm-button";
import { getTaxonomy } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "পড়ুন — অধ্যায়-নোট" };

type Item = {
  id: number;
  title: string;
  excerpt: string;
  words: number;
  updatedAt: Date;
  topicPath: string | null;
};

export default async function NotesIndexPage() {
  const [notes, taxonomy] = await Promise.all([listPublishedNotes(), getTaxonomy()]);

  const topicName = (subjectId: number, topicId: number | null): string | null => {
    if (!topicId) return null;
    const subject = taxonomy.subjects.find((s) => s.id === subjectId);
    const topic = subject?.topics.find((t) => t.id === topicId)
      ?? subject?.topics.flatMap((t) => t.children).find((c) => c.id === topicId);
    return topic ? topic.name : null;
  };

  const toItems = (rows: typeof notes): Item[] =>
    rows.map((note) => ({
      id: note.id,
      title: note.title,
      excerpt: noteExcerpt(note.content),
      words: noteWords(note.content),
      updatedAt: note.updatedAt,
      topicPath: topicName(note.subjectId, note.topicId),
    }));

  // ক্যাটাগরি-অনুসারে গোছানো অধ্যায়; টপিকের নোট আগে, পুরো-ক্যাটাগরির নোট পরে
  const groups = taxonomy.subjects
    .map((subject) => ({
      subject,
      items: toItems(notes.filter((note) => note.subjectId === subject.id && note.topicId)),
      whole: toItems(notes.filter((note) => note.subjectId === subject.id && !note.topicId)),
    }))
    .filter((group) => group.items.length || group.whole.length);
  const known = new Set(taxonomy.subjects.map((s) => s.id));
  const others = toItems(notes.filter((note) => !known.has(note.subjectId)));

  return (
    <div className="shell pt-8">
      <header className="mb-6">
        <h1 className="text-3xl">পড়ুন</h1>
        <p className="mt-2 text-muted">
          অধ্যায়ভিত্তিক পড়ার সহায়িকা — ব্যাকরণ, সাহিত্য ও পরীক্ষার নোট এক জায়গায়।
        </p>
      </header>

      {!groups.length && !others.length && (
        <p className="rounded-md border border-omr-line bg-omr-tint px-4 py-6 text-center">
          এখনো কোনো নোট প্রকাশিত হয়নি। প্রকাশ হলে এখানে দেখা যাবে।
        </p>
      )}

      {groups.map(({ subject, items, whole }) => (
        <section key={subject.id} className="mb-10">
          <h2 className="mb-3 border-b border-omr-line pb-2 text-xl font-bold text-omr">
            {subject.name}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {[...items, ...whole].map((item) => (
              <NoteCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ))}

      {others.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 border-b border-omr-line pb-2 text-xl font-bold text-omr">অন্যান্য</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {others.map((item) => (
              <NoteCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function NoteCard({ item }: { item: Item }) {
  const minutes = Math.max(1, Math.round(item.words / 180));
  return (
    <div className="group flex h-full flex-col rounded-md border border-omr-line bg-white px-4 py-3 transition hover:border-omr hover:bg-omr-tint">
      <Link href={`/notes/${item.id}`} className="min-w-0 flex-1">
        <h3 className="flex items-center gap-1 font-semibold group-hover:text-omr">
          {item.title}
          <ChevronRight className="size-4 flex-none" aria-hidden />
        </h3>
        {item.topicPath && <p className="mt-0.5 text-xs font-medium text-omr">{item.topicPath}</p>}
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.excerpt}</p>
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1 text-xs text-muted">
          <Clock3 className="size-3.5" aria-hidden />
          প্রায় {bn(minutes)} মিনিটের পঠন · {bn(item.words)} শব্দ · হালনাগাদ {formatDate(item.updatedAt)}
        </p>
        <NotebookLmButton noteId={item.id} noteTitle={item.title} compact />
      </div>
    </div>
  );
}
