import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  bookmarks,
  categories,
  questions,
  subjects,
  topics,
  users,
  type Difficulty,
  type QuestionStatus,
  type QuestionType,
} from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { cleanText } from "@/lib/format";

export const PER_PAGE = 20;

const parent = alias(topics, "parent_topic");

const view = {
  id: questions.id,
  type: questions.type,
  text: questions.text,
  options: questions.options,
  correctIndex: questions.correctIndex,
  answer: questions.answer,
  explanation: questions.explanation,
  mathTex: questions.mathTex,
  difficulty: questions.difficulty,
  source: questions.source,
  year: questions.year,
  status: questions.status,
  reviewNote: questions.reviewNote,
  isSample: questions.isSample,
  subjectId: questions.subjectId,
  subject: subjects.name,
  /** সাব-ক্যাটাগরি */
  topicId: sql<number | null>`coalesce(${parent.id}, ${topics.id})`,
  topic: sql<string>`coalesce(${parent.name}, ${topics.name}, '')`,
  /** সাব-ক্যাটাগরির ভেতরের টপিক */
  subTopicId: sql<number | null>`case when ${parent.id} is null then null else ${topics.id} end`,
  subTopic: sql<string>`case when ${parent.id} is null then '' else ${topics.name} end`,
  categoryId: questions.categoryId,
  category: categories.name,
  authorId: questions.authorId,
  author: users.name,
};

const baseQuery = () =>
  db
    .select(view)
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .innerJoin(categories, eq(categories.id, questions.categoryId))
    .leftJoin(topics, eq(topics.id, questions.topicId))
    .leftJoin(parent, eq(parent.id, topics.parentId))
    .leftJoin(users, eq(users.id, questions.authorId));

export type QuestionView = Awaited<ReturnType<typeof baseQuery>>[number];

export type QuestionFilter = {
  q?: string;
  subjectId?: number;
  /** সাব-ক্যাটাগরি বা টপিক; "none" মানে যেগুলোতে সাব-ক্যাটাগরি বসানো হয়নি */
  topicId?: number | "none";
  categoryId?: number;
  difficulty?: Difficulty;
  type?: QuestionType;
  status?: QuestionStatus;
  authorId?: number;
  savedBy?: number;
  /** book = বইয়ের মতো ক্যাটাগরি ধরে (ক্রমিক স্থির থাকে), new = নতুনটি আগে, old = পুরনোটি আগে */
  order?: "book" | "new" | "old";
  /** চাকরি-পরীক্ষার গ্রুপ (papers.bank) */
  bank?: string;
  /** প্রশ্নের বছর */
  year?: number;
  /** এক পৃষ্ঠায় কত প্রশ্ন (ডিফল্ট PER_PAGE) */
  per?: number;
  page?: number;
};

/** দেওয়া সাব-ক্যাটাগরি এবং তার ভেতরের সব টপিক */
export const inTopic = (topicId: number) =>
  or(
    eq(questions.topicId, topicId),
    inArray(
      questions.topicId,
      db.select({ id: topics.id }).from(topics).where(eq(topics.parentId, topicId)),
    ),
  );

const bookOrder = [
  asc(subjects.sortOrder),
  asc(subjects.id),
  sql`coalesce(${parent.sortOrder}, ${topics.sortOrder}) asc nulls last`,
  sql`coalesce(${parent.id}, ${topics.id}) asc nulls last`,
  sql`${parent.id} is not null`,
  asc(topics.sortOrder),
  asc(topics.id),
  asc(questions.id),
];

export async function listQuestions(filter: QuestionFilter) {
  const where: (SQL | undefined)[] = [];
  const term = cleanText(filter.q).slice(0, 200);
  if (term) {
    const like = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    where.push(
      or(
        ilike(questions.text, like),
        ilike(questions.source, like),
        sql`exists (select 1 from jsonb_array_elements_text(${questions.options}) o where o ilike ${like})`,
        inArray(
          questions.topicId,
          db
            .select({ id: topics.id })
            .from(topics)
            .leftJoin(parent, eq(parent.id, topics.parentId))
            .where(or(ilike(topics.name, like), ilike(parent.name, like))),
        ),
      ),
    );
  }
  if (filter.subjectId) where.push(eq(questions.subjectId, filter.subjectId));
  if (filter.topicId === "none") where.push(isNull(questions.topicId));
  else if (filter.topicId) where.push(inTopic(filter.topicId));
  if (filter.categoryId) where.push(eq(questions.categoryId, filter.categoryId));
  if (filter.difficulty) where.push(eq(questions.difficulty, filter.difficulty));
  if (filter.type) where.push(eq(questions.type, filter.type));
  if (filter.status) where.push(eq(questions.status, filter.status));
  if (filter.authorId) where.push(eq(questions.authorId, filter.authorId));
  if (filter.savedBy) {
    where.push(
      inArray(
        questions.id,
        db
          .select({ id: bookmarks.questionId })
          .from(bookmarks)
          .where(eq(bookmarks.userId, filter.savedBy)),
      ),
    );
  }

  if (filter.bank) {
    where.push(
      sql`exists (select 1 from paper_questions pq join papers p on p.id = pq.paper_id where pq.question_id = ${questions.id} and p.bank = ${filter.bank})`,
    );
  }
  if (filter.year) where.push(eq(questions.year, filter.year));

  const condition = and(...where);
  const per = Math.min(Math.max(1, filter.per ?? PER_PAGE), 100);
  const [{ total }] = await db.select({ total: count() }).from(questions).where(condition);
  const pages = Math.max(1, Math.ceil(total / per));
  const page = Math.min(Math.max(1, Math.floor(filter.page ?? 1)), pages);
  const rows = await baseQuery()
    .where(condition)
    .orderBy(
      ...(filter.order === "new"
        ? [desc(questions.id)]
        : filter.order === "old"
          ? [asc(questions.id)]
          : bookOrder),
    )
    .limit(per)
    .offset((page - 1) * per);
  /** first = এই পাতার প্রথম প্রশ্নের ক্রমিক */
  return { rows, total, page, pages, first: (page - 1) * per + 1 };
}

export async function getQuestion(id: number): Promise<QuestionView | null> {
  const [row] = await baseQuery().where(eq(questions.id, id));
  return row ?? null;
}

export async function questionsByIds(ids: number[]): Promise<Map<number, QuestionView>> {
  if (ids.length === 0) return new Map();
  const rows = await baseQuery().where(inArray(questions.id, ids));
  return new Map(rows.map((r) => [r.id, r]));
}

export async function randomQuestion(): Promise<QuestionView | null> {
  const [row] = await baseQuery()
    .where(and(eq(questions.status, "published"), eq(questions.type, "mcq")))
    .orderBy(sql`random()`)
    .limit(1);
  return row ?? null;
}

export async function countPending(): Promise<number> {
  const [{ total }] = await db
    .select({ total: count() })
    .from(questions)
    .where(eq(questions.status, "pending"));
  return total;
}

export async function savedIds(user: SessionUser | null, ids: number[]): Promise<Set<number>> {
  if (!user || ids.length === 0) return new Set();
  const rows = await db
    .select({ id: bookmarks.questionId })
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, user.id), inArray(bookmarks.questionId, ids)));
  return new Set(rows.map((r) => r.id));
}

export function canEdit(
  user: SessionUser | null,
  question: { authorId: number | null },
): boolean {
  return !!user && (user.role === "admin" || question.authorId === user.id);
}

export async function knownIds() {
  const [s, c] = await Promise.all([
    db.select({ id: subjects.id }).from(subjects),
    db.select({ id: categories.id }).from(categories),
  ]);
  return { subjectIds: new Set(s.map((r) => r.id)), categoryIds: new Set(c.map((r) => r.id)) };
}
