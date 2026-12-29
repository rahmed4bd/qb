import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { noteRevisions, users } from "@/db/schema";
import { NoteRestoreButton } from "@/components/note-restore-button";
import { getUser } from "@/lib/auth";
import { bn, formatDate } from "@/lib/format";
import { getNote } from "@/lib/notes";

export const metadata: Metadata = { title: "নোটের ইতিহাস" };

type Props = { params: Promise<{ id: string }> };

export default async function NoteHistoryPage({ params }: Props) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const user = await getUser();
  if (!user) notFound();
  const noteId = Number(id);
  const note = await getNote(noteId);
  if (!note) notFound();

  const revisions = await db
    .select({
      id: noteRevisions.id,
      title: noteRevisions.title,
      content: noteRevisions.content,
      createdAt: noteRevisions.createdAt,
      editor: users.name,
    })
    .from(noteRevisions)
    .leftJoin(users, eq(users.id, noteRevisions.editorId))
    .where(eq(noteRevisions.noteId, noteId))
    .orderBy(desc(noteRevisions.createdAt))
    .limit(50);

  const isAdmin = user.role === "admin";

  return (
    <div className="shell max-w-4xl pt-8">
      <nav aria-label="এখন যেখানে আছেন" className="mb-2 text-sm">
        <Link href={`/notes/${note.id}`} className="text-omr hover:underline">
          {note.title}
        </Link>
        <span className="text-muted"> / ইতিহাস</span>
      </nav>
      <h1 className="mb-2 text-3xl">সম্পাদনার ইতিহাস</h1>
      <p className="mb-6 text-sm text-muted">
        প্রতিটি সম্পাদনার আগে নোটের সংস্করণ এখানে জমা হয়। ভুল হলে অ্যাডমিন পুরোনো সংস্করণ
        ফিরিয়ে আনতে পারেন।
      </p>

      {!revisions.length && (
        <p className="rounded-md border border-omr-line bg-omr-tint px-4 py-6 text-center">
          এখনো কোনো সম্পাদনা হয়নি।
        </p>
      )}

      <ol className="space-y-3">
        {revisions.map((revision) => (
          <li key={revision.id} className="rounded-md border border-omr-line bg-white px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm">
                  <span className="font-semibold">{formatDate(revision.createdAt)}</span>
                  <span className="text-muted">
                    {" "}
                    · সম্পাদক: {revision.editor ?? "অজানা"} · {bn(revision.content.length)} অক্ষর ·
                    শিরোনাম ছিল “{revision.title}”
                  </span>
                </p>
              </div>
              {isAdmin && (
                <NoteRestoreButton noteId={note.id} revisionId={revision.id} />
              )}
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-omr hover:underline">
                এই সংস্করণের লেখা দেখুন
              </summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded bg-neutral-50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                {revision.content}
              </pre>
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}
