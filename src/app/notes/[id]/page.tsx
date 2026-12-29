import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { getUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getNote, noteToc, noteWords } from "@/lib/notes";
import { getTaxonomy } from "@/lib/taxonomy";
import { withQuery } from "@/lib/params";
import { bn } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) return { title: "নোট" };
  const note = await getNote(Number(id));
  return { title: note ? `${note.title} — নোট` : "নোট" };
}

export default async function NotePage({ params }: Props) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [user, note, taxonomy] = await Promise.all([getUser(), getNote(Number(id)), getTaxonomy()]);
  if (!note) notFound();
  if (!note.published && user?.role !== "admin") notFound();

  const subject = taxonomy.subjects.find((s) => s.id === note.subjectId);
  const topic = subject?.topics.find((t) => t.id === note.topicId)
    ?? subject?.topics.flatMap((t) => t.children).find((c) => c.id === note.topicId);
  const toc = noteToc(note.content);
  const questionsHref = withQuery("/questions", {
    subject: subject ? String(subject.id) : "",
    topic: topic ? String(topic.id) : "",
  });

  return (
    <div className="shell pt-6">
      <nav aria-label="এখন যেখানে আছেন" className="mb-2 flex flex-wrap gap-x-2 text-sm">
        {subject && (
          <Link href={questionsHref} className="text-omr hover:underline">
            {subject.name}
            {topic && ` › ${topic.name}`}
          </Link>
        )}
        <span className="text-muted">/ নোট</span>
      </nav>
      <h1 className="mb-2 text-3xl">{note.title}</h1>
      <p className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span>
          {bn(noteWords(note.content))} শব্দ · হালনাগাদ {formatDate(note.updatedAt)}
          {!note.published && " · (অপ্রকাশিত)"}
        </span>
        {user?.role === "admin" && (
          <Link href={`/notes/${note.id}/edit`} className="btn btn-line btn-sm">
            <Pencil className="size-4" aria-hidden />
            সম্পাদনা
          </Link>
        )}
      </p>

      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block">
          <nav
            aria-label="সূচিপত্র"
            className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto pb-4 text-sm"
          >
            <h2 className="mb-2 px-2 text-base font-semibold">সূচিপত্র</h2>
            <ul className="space-y-1">
              {toc.map((entry) => (
                <li key={entry.id} className={entry.level === 3 ? "pl-3 text-muted" : ""}>
                  <a href={`#${entry.id}`} className="hover:underline">
                    {entry.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="min-w-0">
          <div
            className="note-content"
            dangerouslySetInnerHTML={{ __html: note.content }}
          />
          <p className="mt-10 border-t border-omr-line pt-4 text-sm text-muted">
            এই নোটটি {subject?.name ?? "ক্যাটাগরি"}
            {topic ? ` › ${topic.name}` : ""} অধ্যায়ের পড়ার সহায়িকা।{" "}
            <Link href={questionsHref} className="link">
              এই অধ্যায়ের প্রশ্নগুলো দেখুন
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
