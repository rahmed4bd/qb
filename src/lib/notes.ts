import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { chapterNotes, noteRevisions } from "@/db/schema";

export type NoteRow = typeof chapterNotes.$inferSelect;

/**
 * নোট-HTML পরিষ্কার করা: শুধুমাত্র অনুমোদিত ট্যাগ থাকে, বাকি সব ট্যাগ ও
 * গুণ (attribute) ফেলে দেওয়া হয়। লিংক শুধু http(s) হতে পারে।
 */
const ALLOWED = new Set([
  "h2",
  "h3",
  "h4",
  "p",
  "ul",
  "ol",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "td",
  "th",
  "details",
  "summary",
  "div",
  "strong",
  "em",
  "b",
  "i",
  "br",
  "a",
  "code",
  "blockquote",
]);

export function sanitizeNoteHtml(raw: string): string {
  let out = raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "");
  out = out.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)>/g, (whole, tag, attrs) => {
    const name = String(tag).toLowerCase();
    if (!ALLOWED.has(name)) return "";
    if (whole.startsWith("</")) return `</${name}>`;
    const kept: string[] = [];
    const attrRe = /([a-zA-Z-]+)\s*=\s*"([^"]*)"/g;
    let match: RegExpExecArray | null;
    while ((match = attrRe.exec(attrs))) {
      const attr = match[1].toLowerCase();
      const value = match[2];
      if (name === "a" && attr === "href" && /^https?:\/\//i.test(value)) {
        kept.push(`href="${value}"`);
      } else if ((name === "td" || name === "th") && (attr === "colspan" || attr === "rowspan") && /^\d{1,3}$/.test(value)) {
        kept.push(`${attr}="${value}"`);
      } else if (attr === "class" && /^nc-[a-z-]+$/.test(value)) {
        kept.push(`class="${value}"`);
      }
    }
    return `<${name}${kept.length ? ` ${kept.join(" ")}` : ""}>`;
  });
  return out.trim();
}

/** প্রশ্ন-তালিকায় দেখানোর জন্য: টপিকের নোট, না পেলে ক্যাটাগরির নোট */
export async function getNoteFor(
  subjectId: number | undefined,
  topicId: number | undefined,
): Promise<NoteRow | null> {
  if (topicId) {
    const [row] = await db
      .select()
      .from(chapterNotes)
      .where(eq(chapterNotes.topicId, topicId))
      .limit(1);
    if (row) return row;
  }
  if (subjectId) {
    const [row] = await db
      .select()
      .from(chapterNotes)
      .where(and(eq(chapterNotes.subjectId, subjectId), isNull(chapterNotes.topicId)))
      .limit(1);
    if (row) return row;
  }
  return null;
}

export async function getNote(id: number): Promise<NoteRow | null> {
  const [row] = await db.select().from(chapterNotes).where(eq(chapterNotes.id, id)).limit(1);
  return row ?? null;
}

/** তালিকা-কার্ডে দেখানোর ছোট অংশ (HTML ট্যাগ ছাড়া) */
export function noteExcerpt(content: string, max = 240): string {
  const text = content
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** মোটামুটি শব্দসংখ্যা */
export function noteWords(content: string): number {
  const text = content.replace(/<[^>]+>/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

/** পড়ুন-তালিকার জন্য প্রকাশিত সব নোট */
export async function listPublishedNotes(): Promise<NoteRow[]> {
  return db
    .select()
    .from(chapterNotes)
    .where(eq(chapterNotes.published, true))
    .orderBy(desc(chapterNotes.updatedAt));
}

/** ক্রম-নেভিগেশনের জন্য হালকা তালিকা (শুধু শনাক্তকরণ ও শিরোনাম) */
export type NoteRef = { id: number; title: string; subjectId: number; topicId: number | null };

export async function listPublishedNoteRefs(): Promise<NoteRef[]> {
  return db
    .select({
      id: chapterNotes.id,
      title: chapterNotes.title,
      subjectId: chapterNotes.subjectId,
      topicId: chapterNotes.topicId,
    })
    .from(chapterNotes)
    .where(eq(chapterNotes.published, true));
}

/** সম্পাদনার আগে বর্তমান সংস্করণ ইতিহাসে রাখা */
export async function saveRevision(
  note: Pick<NoteRow, "id" | "title" | "content">,
  editorId: number | null,
): Promise<void> {
  await db.insert(noteRevisions).values({
    noteId: note.id,
    title: note.title,
    content: note.content,
    editorId,
  });
}
