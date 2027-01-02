import { and, asc, desc, eq, inArray, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { paperQuestions, papers, questions } from "@/db/schema";
import { bn, cleanText, toAsciiDigits } from "@/lib/format";
import { ApiError } from "@/lib/http";
import { questionsByIds, type QuestionView } from "@/lib/questions";
import type { Tx } from "@/lib/taxonomy";

export type PaperSummary = typeof papers.$inferSelect & {
  mcq: number;
  written: number;
};

/** প্রশ্নব্যাংকের নাম ধরে, নতুন সাল আগে; একই সালে আগে-আমদানি-করা (উচ্চতর পরীক্ষা) আগে। পাঠক খালি প্রশ্নপত্র দেখেন না। */
export async function listPapers(includeEmpty: boolean): Promise<PaperSummary[]> {
  const published = sql`${questions.status} = 'published'`;
  const rows = await db
    .select({
      paper: papers,
      mcq: sql<number>`(count(*) filter (where ${questions.type} = 'mcq' and ${published}))::int`,
      written: sql<number>`(count(*) filter (where ${questions.type} = 'written' and ${published}))::int`,
    })
    .from(papers)
    .leftJoin(paperQuestions, eq(paperQuestions.paperId, papers.id))
    .leftJoin(questions, eq(questions.id, paperQuestions.questionId))
    .groupBy(papers.id)
    .orderBy(asc(papers.bank), sql`${papers.year} desc nulls last`, asc(papers.id));
  const list = rows.map((r) => ({ ...r.paper, mcq: r.mcq, written: r.written }));
  return includeEmpty ? list : list.filter((p) => p.mcq + p.written > 0);
}

export type PaperItem = { question: QuestionView; marks: number };
export type PaperSection = { name: string; items: PaperItem[] };

export async function getPaper(id: number, includeHidden: boolean) {
  const [paper] = await db.select().from(papers).where(eq(papers.id, id));
  if (!paper) return null;
  const links = await db
    .select()
    .from(paperQuestions)
    .where(eq(paperQuestions.paperId, id))
    .orderBy(asc(paperQuestions.position));
  const views = await questionsByIds(links.map((l) => l.questionId));
  // অংশগুলো প্রথম যেখানে দেখা যায় সেই ক্রমে; পরে যোগ করা প্রশ্ন নিজের অংশের শেষে বসে
  const sections = new Map<string, PaperItem[]>();
  for (const link of links) {
    const question = views.get(link.questionId);
    if (!question || (!includeHidden && question.status !== "published")) continue;
    const items = sections.get(link.section) ?? [];
    items.push({ question, marks: link.marks });
    sections.set(link.section, items);
  }
  return {
    paper,
    sections: [...sections].map(([name, items]): PaperSection => ({ name, items })),
  };
}

/** কোন কোন প্রশ্নপত্রে প্রশ্নটি আছে */
export async function papersWith(questionId: number) {
  return db
    .select({ id: papers.id, title: papers.title })
    .from(paperQuestions)
    .innerJoin(papers, eq(papers.id, paperQuestions.paperId))
    .where(eq(paperQuestions.questionId, questionId))
    .orderBy(desc(papers.year));
}

/** ইমপোর্ট ও বাছাইয়ের ঘরগুলোর জন্য: প্রতিটি প্রশ্নপত্র ও তার অংশগুলোর নাম */
export async function paperChoices() {
  const [list, sections] = await Promise.all([
    db
      .select({ id: papers.id, title: papers.title, categoryId: papers.categoryId })
      .from(papers)
      .orderBy(sql`${papers.year} desc nulls last`, desc(papers.id)),
    db
      .select({ paperId: paperQuestions.paperId, section: paperQuestions.section })
      .from(paperQuestions)
      .groupBy(paperQuestions.paperId, paperQuestions.section)
      .orderBy(sql`min(${paperQuestions.position})`),
  ]);
  return list.map((p) => ({
    ...p,
    sections: sections.filter((s) => s.paperId === p.id && s.section).map((s) => s.section),
  }));
}

export type PaperChoice = Awaited<ReturnType<typeof paperChoices>>[number];

/** প্রশ্নগুলো প্রশ্নপত্রের শেষে, দেওয়া ক্রমেই যোগ করা। আগে থাকলে শুধু অংশটি বদলায় না। */
export async function addToPaper(
  tx: Tx,
  paperId: number,
  section: string,
  questionIds: number[],
): Promise<number> {
  if (questionIds.length === 0) return 0;
  // একই প্রশ্নপত্রে একসঙ্গে দুজন যোগ করলে যেন ক্রমিক না মিশে যায়
  const [paper] = await tx
    .select({ id: papers.id })
    .from(papers)
    .where(eq(papers.id, paperId))
    .for("update");
  if (!paper) throw new ApiError(404, "প্রশ্নপত্রটি আর নেই। পাতাটি আবার খুলুন।");
  const [{ last }] = await tx
    .select({ last: max(paperQuestions.position) })
    .from(paperQuestions)
    .where(eq(paperQuestions.paperId, paperId));
  const already = await tx
    .select({ id: paperQuestions.questionId })
    .from(paperQuestions)
    .where(
      and(eq(paperQuestions.paperId, paperId), inArray(paperQuestions.questionId, questionIds)),
    );
  const have = new Set(already.map((r) => r.id));
  const fresh = [...new Set(questionIds)].filter((id) => !have.has(id));
  if (fresh.length === 0) return 0;
  await tx.insert(paperQuestions).values(
    fresh.map((questionId, i) => ({
      paperId,
      questionId,
      section,
      position: (last ?? 0) + 1 + i,
    })),
  );
  return fresh.length;
}

export const cleanSection = (value: unknown) => cleanText(value).replace(/\s+/g, " ").slice(0, 60);

/** প্রশ্নপত্রের ফর্ম যাচাই */
export function readPaper(body: Record<string, unknown>) {
  const fields: Record<string, string> = {};
  const bank = cleanSection(body.bank);
  const title = cleanText(body.title).replace(/\s+/g, " ").slice(0, 150);
  if (bank.length < 2) fields.bank = "প্রশ্নব্যাংকের নাম লিখুন।";
  if (title.length < 3) fields.title = "প্রশ্নপত্রের নাম লিখুন।";
  const categoryId = Number(body.categoryId) || 0;
  if (!categoryId) fields.categoryId = "পরীক্ষার ধরন বেছে নিন।";

  const number = (value: unknown, fallback: number) => {
    const text = toAsciiDigits(cleanText(String(value ?? "")));
    return text ? Number(text) : fallback;
  };
  const year = number(body.year, 0) || null;
  if (year !== null && !(Number.isInteger(year) && year >= 1900 && year <= 2100)) {
    fields.year = `চার অঙ্কের সাল লিখুন, যেমন ${bn(2024)}।`;
  }
  const minutes = number(body.minutes, 45);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
    fields.minutes = "সময় ১ থেকে ১৮০ মিনিটের মধ্যে দিন।";
  }
  const negativeMark = number(body.negativeMark, 0);
  if (!(negativeMark >= 0 && negativeMark <= 1)) {
    fields.negativeMark = "০ থেকে ১-এর মধ্যে দিন, যেমন ০.২৫।";
  }
  if (Object.keys(fields).length > 0) {
    throw new ApiError(422, "চিহ্নিত ঘরগুলো ঠিক করুন।", fields);
  }
  return {
    bank,
    title,
    year,
    minutes,
    negativeMark,
    instructions: cleanText(body.instructions).slice(0, 1000),
    categoryId,
  };
}
