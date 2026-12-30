import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, History, Pencil } from "lucide-react";
import { AiNoteBar } from "@/components/ai-note-bar";
import { KUBIJNANI_ENABLED } from "@/lib/feature-flags";
import { NotebookLmButton } from "@/components/notebook-lm-button";
import { getUser } from "@/lib/auth";
import { formatDate, bn } from "@/lib/format";
import { listPublishedNoteRefs, getNote, noteWords } from "@/lib/notes";
import { noteStructure } from "@/lib/note-view";
import { getTaxonomy } from "@/lib/taxonomy";
import { withQuery } from "@/lib/params";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) return { title: "নোট" };
  const note = await getNote(Number(id));
  return { title: note ? `${note.title} — পড়ুন` : "নোট" };
}

/** ক্যাটাগরি → টপিক-ক্রম ধরে সব প্রকাশিত নোটের ক্রম (আগের/পরের অধ্যায়ের জন্য) */
function orderNoteRefs(
  refs: { id: number; title: string; subjectId: number; topicId: number | null }[],
  taxonomy: Awaited<ReturnType<typeof getTaxonomy>>,
) {
  const ordered: typeof refs = [];
  for (const subject of taxonomy.subjects) {
    const subjectRefs = refs.filter((ref) => ref.subjectId === subject.id);
    if (!subjectRefs.length) continue;
    for (const topic of subject.topics) {
      const topicRef = subjectRefs.find((ref) => ref.topicId === topic.id);
      if (topicRef) ordered.push(topicRef);
      for (const child of topic.children) {
        const childRef = subjectRefs.find((ref) => ref.topicId === child.id);
        if (childRef) ordered.push(childRef);
      }
    }
    ordered.push(...subjectRefs.filter((ref) => !ref.topicId));
  }
  const rest = refs.filter((ref) => !ordered.includes(ref));
  return [...ordered, ...rest];
}

export default async function NotePage({ params }: Props) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [user, note, taxonomy, refs] = await Promise.all([
    getUser(),
    getNote(Number(id)),
    getTaxonomy(),
    listPublishedNoteRefs(),
  ]);
  if (!note) notFound();
  if (!note.published && user?.role !== "admin") notFound();

  const subject = taxonomy.subjects.find((s) => s.id === note.subjectId);
  const topic = subject?.topics.find((t) => t.id === note.topicId)
    ?? subject?.topics.flatMap((t) => t.children).find((c) => c.id === note.topicId);
  const { intro, sections } = noteStructure(note.content);
  const canEdit = Boolean(user); // উইকি-ধাঁচ: লগইন করলেই সেকশন সম্পাদনা করা যায়
  const isAdmin = user?.role === "admin";

  const questionsHref = withQuery("/questions", {
    subject: subject ? String(subject.id) : "",
    topic: topic ? String(topic.id) : "",
  });

  const ordered = orderNoteRefs(refs, taxonomy);
  const idx = ordered.findIndex((ref) => ref.id === note.id);
  const prev = idx > 0 ? ordered[idx - 1] : null;
  const next = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;

  const words = bn(noteWords(note.content));

  return (
    <div className="shell pt-6">
      <nav aria-label="এখন যেখানে আছেন" className="mb-2 flex flex-wrap items-center gap-x-2 text-sm">
        <Link href="/notes" className="text-omr hover:underline">
          পড়ুন
        </Link>
        {subject && (
          <Link href={questionsHref} className="text-omr hover:underline">
            › {subject.name}
            {topic && ` › ${topic.name}`}
          </Link>
        )}
      </nav>
      <h1 className="mb-2 text-3xl">{note.title}</h1>
      <p className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span>
          {words} শব্দ · হালনাগাদ {formatDate(note.updatedAt)}
          {!note.published && " · (অপ্রকাশিত)"}
        </span>
        {note.published && <NotebookLmButton noteId={note.id} noteTitle={note.title} />}
        {canEdit && (
          <Link href={`/notes/${note.id}/history`} className="link inline-flex items-center gap-1">
            <History className="size-4" aria-hidden />
            ইতিহাস
          </Link>
        )}
        {isAdmin && (
          <Link href={`/notes/${note.id}/edit`} className="btn btn-line btn-sm">
            <Pencil className="size-4" aria-hidden />
            পুরোটা সম্পাদনা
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
              {sections.map((section) => (
                <li key={section.anchor} className={section.level === 3 ? "pl-3 text-muted" : ""}>
                  <a href={`#${section.anchor}`} className="hover:underline">
                    {section.headingHtml.replace(/<[^>]+>/g, "").trim()}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="min-w-0">
          {/* ছোট পর্দায় উইকিপিডিয়ার মতো ভাঁজ-খোলা সূচিপত্র */}
          {sections.length > 1 && (
            <details className="toc-box lg:hidden">
              <summary>সূচিপত্র</summary>
              <nav className="toc-box-body">
                <ul className="space-y-1">
                  {sections.map((section) => (
                    <li key={section.anchor} className={section.level === 3 ? "pl-4 text-muted" : ""}>
                      <a href={`#${section.anchor}`} className="hover:underline">
                        {section.headingHtml.replace(/<[^>]+>/g, "").trim()}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          )}

          {intro.trim() && (
            <div className="note-content" dangerouslySetInnerHTML={{ __html: intro }} />
          )}

          {sections.map((section) => {
            const Tag = (section.level === 2 ? "h2" : "h3") as "h2" | "h3";
            return (
              <section key={section.anchor} aria-labelledby={section.anchor}>
                <div className="wiki-h">
                  <Tag id={section.anchor} dangerouslySetInnerHTML={{ __html: section.headingHtml }} />
                  {canEdit && (
                    <Link
                      href={`/notes/${note.id}/edit/section/${section.anchor}`}
                      className="wiki-edit"
                    >
                      [সম্পাদনা]
                    </Link>
                  )}
                </div>
                <div className="note-content" dangerouslySetInnerHTML={{ __html: section.body }} />
              </section>
            );
          })}

          {KUBIJNANI_ENABLED && <AiNoteBar noteId={note.id} noteTitle={note.title} signedIn={Boolean(user)} />}

          {prev && (
            <nav aria-label="অধ্যায় বদল" className="wiki-prevnext">
              <Link href={`/notes/${prev.id}`} className="group min-w-0">
                <span className="flex items-center gap-1 text-xs text-muted">
                  <ChevronLeft className="size-4" aria-hidden />
                  আগের অধ্যায়
                </span>
                <span className="block truncate font-semibold group-hover:text-omr">
                  {prev.title}
                </span>
              </Link>
              {next && (
                <Link href={`/notes/${next.id}`} className="group min-w-0 text-right">
                  <span className="flex items-center justify-end gap-1 text-xs text-muted">
                    পরের অধ্যায়
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                  <span className="block truncate font-semibold group-hover:text-omr">
                    {next.title}
                  </span>
                </Link>
              )}
            </nav>
          )}

          <p className="mt-6 border-t border-omr-line pt-4 text-sm text-muted">
            এই নোটটি {subject?.name ?? "ক্যাটাগরি"}
            {topic ? ` › ${topic.name}` : ""} অধ্যায়ের পড়ার সহায়িকা।{" "}
            <Link href={questionsHref} className="link">
              এই অধ্যায়ের প্রশ্নগুলো দেখুন
            </Link>{" "}
            বা <Link href="/notes" className="link">সব নোট দেখুন</Link>।
          </p>
        </div>
      </div>
    </div>
  );
}
