import { and, asc, count, eq, inArray, isNull, max, ne, sql } from "drizzle-orm";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { categories, questions, subjects, topics } from "@/db/schema";
import { bn, cleanText } from "@/lib/format";
import { ApiError } from "@/lib/http";

/*
 * নামের মানে: subject = ক্যাটাগরি, topic = সাব-ক্যাটাগরি, subTopic = তার ভেতরের টপিক,
 * category = পরীক্ষা।
 */

type Counts = { total: number; published: number };
export type LeafNode = Counts & { id: number; name: string };
export type TopicNode = LeafNode & { children: LeafNode[] };
export type SubjectNode = LeafNode & { topics: TopicNode[] };
export type Taxonomy = { subjects: SubjectNode[]; categories: LeafNode[] };

/** ফর্মে পাঠানোর হালকা রূপ, প্রশ্নের সংখ্যা ছাড়া */
export type FormTaxonomy = {
  subjects: {
    id: number;
    name: string;
    topics: { id: number; name: string; children: { id: number; name: string }[] }[];
  }[];
  categories: { id: number; name: string }[];
};

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const getTaxonomyUncached = async (): Promise<Taxonomy> => {
  const [subjectRows, topicRows, categoryRows, counts] = await Promise.all([
    db.select().from(subjects).orderBy(asc(subjects.sortOrder), asc(subjects.id)),
    db.select().from(topics).orderBy(asc(topics.sortOrder), asc(topics.id)),
    db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)),
    db
      .select({
        subjectId: questions.subjectId,
        topicId: questions.topicId,
        categoryId: questions.categoryId,
        total: count(),
        published: sql<number>`(count(*) filter (where ${questions.status} = 'published'))::int`,
      })
      .from(questions)
      .groupBy(questions.subjectId, questions.topicId, questions.categoryId),
  ]);

  const bySubject = new Map<number, Counts>();
  const byTopic = new Map<number, Counts>();
  const byCategory = new Map<number, Counts>();
  const add = (map: Map<number, Counts>, id: number, c: Counts) => {
    const sum = map.get(id) ?? { total: 0, published: 0 };
    map.set(id, { total: sum.total + c.total, published: sum.published + c.published });
  };
  const parentOf = new Map(topicRows.map((t) => [t.id, t.parentId]));
  for (const c of counts) {
    add(bySubject, c.subjectId, c);
    add(byCategory, c.categoryId, c);
    if (c.topicId === null) continue;
    add(byTopic, c.topicId, c);
    const parent = parentOf.get(c.topicId);
    if (parent) add(byTopic, parent, c);
  }
  const none = { total: 0, published: 0 };
  const leaf = (row: { id: number; name: string }, map: Map<number, Counts>): LeafNode => ({
    id: row.id,
    name: row.name,
    ...(map.get(row.id) ?? none),
  });

  return {
    subjects: subjectRows.map((s) => ({
      ...leaf(s, bySubject),
      topics: topicRows
        .filter((t) => t.subjectId === s.id && t.parentId === null)
        .map((t) => ({
          ...leaf(t, byTopic),
          children: topicRows.filter((c) => c.parentId === t.id).map((c) => leaf(c, byTopic)),
        })),
    })),
    categories: categoryRows.map((c) => leaf(c, byCategory)),
  };
};

export function formTaxonomy(taxonomy: Taxonomy): FormTaxonomy {
  const plain = ({ id, name }: LeafNode) => ({ id, name });
  return {
    subjects: taxonomy.subjects.map((s) => ({
      ...plain(s),
      topics: s.topics.map((t) => ({ ...plain(t), children: t.children.map(plain) })),
    })),
    categories: taxonomy.categories.map(plain),
  };
}

/** পাঠকদের জন্য: যেসব সাব-ক্যাটাগরি ও টপিকে এখনো প্রকাশিত প্রশ্ন নেই সেগুলো বাদ */
export function withoutEmpty(taxonomy: Taxonomy): Taxonomy {
  return {
    ...taxonomy,
    subjects: taxonomy.subjects.map((s) => ({
      ...s,
      topics: s.topics
        .filter((t) => t.published > 0)
        .map((t) => ({ ...t, children: t.children.filter((c) => c.published > 0) })),
    })),
  };
}

/** ঠিকানার (URL) আইডি থেকে কোন ক্যাটাগরি, সাব-ক্যাটাগরি ও টপিক খোলা আছে তা বের করা */
export function locate(taxonomy: Taxonomy, subjectId?: number, topicId?: number) {
  if (topicId) {
    for (const subject of taxonomy.subjects) {
      for (const topic of subject.topics) {
        if (topic.id === topicId) return { subject, topic, subTopic: undefined };
        const subTopic = topic.children.find((c) => c.id === topicId);
        if (subTopic) return { subject, topic, subTopic };
      }
    }
  }
  const subject = taxonomy.subjects.find((s) => s.id === subjectId);
  return { subject, topic: undefined, subTopic: undefined };
}

export type Place = ReturnType<typeof locate>;

/**
 * নাম ধরে সাব-ক্যাটাগরি ও টপিক খুঁজে সবচেয়ে ভেতরেরটির আইডি দেয়। create হলে (অ্যাডমিন)
 * না থাকলে নতুন তৈরি করে, নইলে জানিয়ে দেয় যে তালিকায় নেই।
 */
export async function resolveTopic(
  tx: Tx,
  subjectId: number,
  topic: string,
  subTopic: string,
  create: boolean,
): Promise<number | null> {
  const findOrCreate = async (parentId: number | null, name: string): Promise<number> => {
    const match = and(
      eq(topics.subjectId, subjectId),
      parentId === null ? isNull(topics.parentId) : eq(topics.parentId, parentId),
      eq(topics.name, name),
    );
    const find = () => tx.select({ id: topics.id }).from(topics).where(match);
    const [found] = await find();
    if (found) return found.id;
    if (!create) {
      const message = `‘${name}’ নামে সাব-ক্যাটাগরি নেই। তালিকা থেকে বেছে নিন।`;
      throw new ApiError(422, message, { topic: message });
    }
    const [{ last }] = await tx
      .select({ last: max(topics.sortOrder) })
      .from(topics)
      .where(eq(topics.subjectId, subjectId));
    const [created] = await tx
      .insert(topics)
      .values({ subjectId, parentId, name, sortOrder: (last ?? 0) + 1 })
      .onConflictDoNothing()
      .returning({ id: topics.id });
    return created ? created.id : (await find())[0].id;
  };

  if (!topic) return null;
  const root = await findOrCreate(null, topic);
  return subTopic ? findOrCreate(root, subTopic) : root;
}

/* ---------- অ্যাডমিনের যোগ, নাম বদল ও মোছা ---------- */

function readName(value: unknown): string {
  const name = cleanText(value).replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) throw new ApiError(422, "নাম লিখুন।", { name: "নাম লিখুন।" });
  return name;
}

const duplicate = () =>
  new ApiError(409, "এই নামে আগেই একটি আছে।", { name: "এই নামে আগেই একটি আছে।" });
const missing = () => new ApiError(404, "খুঁজে পাওয়া যায়নি। পাতাটি আবার খুলুন।");

const flat = (kind: string) => {
  if (kind === "subjects") return { table: subjects, column: questions.subjectId };
  if (kind === "categories") return { table: categories, column: questions.categoryId };
  throw missing();
};

export async function createTerm(kind: string, body: Record<string, unknown>): Promise<number> {
  const name = readName(body.name);

  if (kind === "topics") {
    let subjectId = Number(body.subjectId) || 0;
    const parentId = Number(body.parentId) || null;
    if (parentId) {
      const [parent] = await db.select().from(topics).where(eq(topics.id, parentId));
      if (!parent || parent.parentId !== null) throw missing();
      subjectId = parent.subjectId;
    }
    const [subject] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, subjectId));
    if (!subject) throw missing();
    const [{ last }] = await db
      .select({ last: max(topics.sortOrder) })
      .from(topics)
      .where(eq(topics.subjectId, subjectId));
    const [row] = await db
      .insert(topics)
      .values({ subjectId, parentId, name, sortOrder: (last ?? 0) + 1 })
      .onConflictDoNothing()
      .returning({ id: topics.id });
    if (!row) throw duplicate();
    return row.id;
  }

  const { table } = flat(kind);
  const [{ last }] = await db.select({ last: max(table.sortOrder) }).from(table);
  const [row] = await db
    .insert(table)
    .values({ name, sortOrder: (last ?? 0) + 1 })
    .onConflictDoNothing()
    .returning({ id: table.id });
  if (!row) throw duplicate();
  return row.id;
}

export async function renameTerm(kind: string, id: number, value: unknown): Promise<void> {
  const name = readName(value);

  if (kind === "topics") {
    const [topic] = await db.select().from(topics).where(eq(topics.id, id));
    if (!topic) throw missing();
    const [clash] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(
        and(
          eq(topics.subjectId, topic.subjectId),
          topic.parentId === null ? isNull(topics.parentId) : eq(topics.parentId, topic.parentId),
          eq(topics.name, name),
          ne(topics.id, id),
        ),
      );
    if (clash) throw duplicate();
    await db.update(topics).set({ name }).where(eq(topics.id, id));
    return;
  }

  const { table } = flat(kind);
  const [clash] = await db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.name, name), ne(table.id, id)));
  if (clash) throw duplicate();
  const rows = await db.update(table).set({ name }).where(eq(table.id, id)).returning();
  if (rows.length === 0) throw missing();
}

export async function deleteTerm(kind: string, id: number): Promise<void> {
  if (kind === "topics") {
    await db.transaction(async (tx) => {
      const [topic] = await tx.select().from(topics).where(eq(topics.id, id));
      if (!topic) throw missing();
      const inside = tx.select({ id: topics.id }).from(topics).where(eq(topics.parentId, id));
      // প্রশ্ন মোছে না, এক ধাপ ওপরে উঠে যায়
      await tx
        .update(questions)
        .set({ topicId: topic.parentId })
        .where(sql`${eq(questions.topicId, id)} or ${inArray(questions.topicId, inside)}`);
      await tx.delete(topics).where(eq(topics.id, id));
    });
    return;
  }

  const { table, column } = flat(kind);
  const [{ total }] = await db.select({ total: count() }).from(questions).where(eq(column, id));
  if (total > 0) {
    throw new ApiError(
      409,
      `এর অধীনে ${bn(total)}টি প্রশ্ন আছে। আগে সেগুলো অন্য জায়গায় নিন বা মুছুন, তারপর এটি মুছতে পারবেন।`,
    );
  }
  await db.delete(table).where(eq(table.id, id));
}

/** ৫ মিনিটের ভাগ-করা ক্যাশ: ট্যাক্সনমি প্রতি-অনুরোধে ডিবি-রাউন্ডট্রিপ খায় না */
export const getTaxonomy = cache(
  unstable_cache(getTaxonomyUncached, ["taxonomy"], { revalidate: 300, tags: ["taxonomy"] }),
);
