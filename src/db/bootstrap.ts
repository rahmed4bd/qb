import { and, count, eq, max, sql } from "drizzle-orm";
import { questionKey } from "@/lib/format";
import { resolveTopic, type Tx } from "@/lib/taxonomy";
import { db } from "./index";
import { DU_KHA_2022 } from "./papers/du-kha-2022-23";
import { DU_KHA_2023 } from "./papers/du-kha-2023-24";
import { DU_KHA_2024 } from "./papers/du-kha-2024-25";
import { BB_AD_2026 } from "./papers/bb-ad-2026";
import { BCS_49 } from "./papers/bcs-49";
import { BCS_51_SPECIAL } from "./papers/bcs-51-special";
import { BCS_50 } from "./papers/bcs-50";
import type { PaperSeed } from "./papers/shared";
import { SAMAS_NOTE } from "./notes/samas";
import type { NoteSeed } from "./notes/shared";
import { SCHEMA_SQL } from "./schema-sql";
import { chapterNotes } from "./schema";
import {
  appSeeds,
  categories,
  paperQuestions,
  papers,
  questions,
  subjects,
  topics,
} from "./schema";
import { CATEGORIES, MCQS, SUBJECTS, WRITTEN } from "./seed-data";
import { UPGRADE_SQL } from "./upgrade-sql";

const nfc = (s: string) => s.normalize("NFC");

/** নমুনা প্রশ্নগুলো একই গঠনে, ক্যাটাগরির ক্রমে */
export function sampleQuestions() {
  const mcqs = MCQS.flatMap((list, subject) =>
    list.map(([category, topic, difficulty, text, options, correct, explanation, sub, source]) => ({
      subject,
      category,
      topic: nfc(topic),
      subTopic: nfc(sub ?? ""),
      values: {
        type: "mcq" as const,
        difficulty,
        text: nfc(text),
        options: options.map(nfc),
        correctIndex: correct as number | null,
        answer: "",
        explanation: nfc(explanation),
        source: nfc(source ?? ""),
      },
    })),
  );
  const written = WRITTEN.map(
    ([subject, category, topic, difficulty, text, answer, explanation, sub, source]) => ({
      subject,
      category,
      topic: nfc(topic),
      subTopic: nfc(sub ?? ""),
      values: {
        type: "written" as const,
        difficulty,
        text: nfc(text),
        options: [] as string[],
        correctIndex: null as number | null,
        answer: nfc(answer),
        explanation: nfc(explanation),
        source: nfc(source ?? ""),
      },
    }),
  );
  return [...mcqs, ...written];
}

/**
 * অ্যাপ চালুর সময় একবার চলে। খালি ডেটাবেজে টেবিল ও নমুনা প্রশ্ন বসায়, তাই নতুন হোস্টিংয়ে
 * শুধু DATABASE_URL দিলেই চলে। পুরোনো ডেটাবেজ হলে আগের তথ্য রেখে নতুন গঠনে আনে।
 */
export async function bootstrapDatabase() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(724001)`);

    const found = await tx.execute<{ t: string | null }>(
      sql`select to_regclass('public.questions')::text as t`,
    );
    await tx.execute(sql.raw(found.rows[0]?.t ? UPGRADE_SQL : SCHEMA_SQL));

    const [{ total }] = await tx.select({ total: count() }).from(subjects);
    if (total === 0) await seedSamples(tx);
    await seedPaper(tx, DU_KHA_2024);
    await seedPaper(tx, DU_KHA_2023);
    await seedPaper(tx, DU_KHA_2022);
    await seedPaper(tx, BB_AD_2026);
    await seedPaper(tx, BCS_49);
    await seedPaper(tx, BCS_51_SPECIAL);
    await seedPaper(tx, BCS_50);
    for (const seed of [DU_KHA_2024, DU_KHA_2023, DU_KHA_2022]) await revisePaper(tx, seed);
    for (const seed of [DU_KHA_2024, DU_KHA_2023, DU_KHA_2022]) await refreshExplanations(tx, seed);
    await revisePaper(tx, BB_AD_2026);
    await seedNote(tx, SAMAS_NOTE);
  });
}

/** একেবারে খালি ডেটাবেজে ক্যাটাগরি, পরীক্ষার তালিকা ও নমুনা প্রশ্ন */
async function seedSamples(tx: Tx) {
  const subjectRows = await tx
    .insert(subjects)
    .values(SUBJECTS.map((name, i) => ({ name: nfc(name), sortOrder: i })))
    .returning({ id: subjects.id });
  const categoryRows = await tx
    .insert(categories)
    .values(CATEGORIES.map((name, i) => ({ name: nfc(name), sortOrder: i })))
    .returning({ id: categories.id });

  const topicIds = new Map<string, number>();
  const topicId = async (subjectId: number, parentId: number | null, name: string) => {
    const key = `${subjectId}/${parentId}/${name}`;
    const known = topicIds.get(key);
    if (known) return known;
    const [row] = await tx
      .insert(topics)
      .values({ subjectId, parentId, name, sortOrder: topicIds.size })
      .returning({ id: topics.id });
    topicIds.set(key, row.id);
    return row.id;
  };

  const rows = [];
  for (const item of sampleQuestions()) {
    const subjectId = subjectRows[item.subject].id;
    const root = await topicId(subjectId, null, item.topic);
    rows.push({
      ...item.values,
      subjectId,
      categoryId: categoryRows[item.category].id,
      topicId: item.subTopic ? await topicId(subjectId, root, item.subTopic) : root,
      status: "published" as const,
      isSample: true,
    });
  }
  await tx.insert(questions).values(rows);
}

/**
 * সঙ্গে দেওয়া একটি প্রশ্নপত্র বসানো। app_seeds-এ চিহ্ন থাকলে আর কিছু করে না, তাই অ্যাডমিনের
 * মোছা বা বদলানো জিনিস পরের বার চালুর সময় ফিরে আসে না।
 */
async function seedPaper(tx: Tx, seed: PaperSeed) {
  const [first] = await tx
    .insert(appSeeds)
    .values({ key: seed.key })
    .onConflictDoNothing()
    .returning({ key: appSeeds.key });
  if (!first) return;

  const termId = async (table: typeof subjects | typeof categories, raw: string) => {
    const name = nfc(raw);
    const find = () => tx.select({ id: table.id }).from(table).where(eq(table.name, name));
    const [found] = await find();
    if (found) return found.id;
    const [{ last }] = await tx.select({ last: max(table.sortOrder) }).from(table);
    await tx.insert(table).values({ name, sortOrder: (last ?? 0) + 1 });
    return (await find())[0].id;
  };

  const categoryId = await termId(categories, seed.category);
  const [paper] = await tx
    .insert(papers)
    .values({
      bank: nfc(seed.bank),
      title: nfc(seed.title),
      instructions: nfc(seed.instructions),
      year: seed.year,
      minutes: seed.minutes,
      negativeMark: seed.negativeMark,
      categoryId,
    })
    .onConflictDoNothing()
    .returning({ id: papers.id });
  if (!paper) return;

  let position = 0;
  for (const section of seed.sections) {
    for (const q of section.questions) {
      const subjectId = await termId(subjects, q.subject);
      const text = nfc(q.text);
      const options = q.options.map(nfc);
      const sameText = await tx
        .select({ id: questions.id, options: questions.options })
        .from(questions)
        .where(eq(questions.text, text));
      let question: { id: number } | undefined = sameText.find(
        (found) => questionKey(text, found.options) === questionKey(text, options),
      );
      if (!question) {
        [question] = await tx
          .insert(questions)
          .values({
            type: q.type,
            text,
            options,
            correctIndex: q.correctIndex,
            answer: nfc(q.answer),
            explanation: nfc(q.explanation),
            mathTex: q.mathTex ?? null,
            source: nfc(seed.source),
            subjectId,
            categoryId,
            topicId: await resolveTopic(tx, subjectId, nfc(q.topic), nfc(q.subTopic), true),
            status: "published",
          })
          .returning({ id: questions.id });
      }
      await tx
        .insert(paperQuestions)
        .values({
          paperId: paper.id,
          questionId: question.id,
          section: nfc(section.name),
          position: ++position,
          marks: q.marks,
        })
        .onConflictDoNothing();
    }
  }
}

/**
 * যাচাইয়ের পর প্রশ্নপত্রের সংশোধন আগে বসানো ডেটাবেজেও পৌঁছে দেয় (একবারই)। অ্যাডমিন যে প্রশ্ন
 * সম্পাদনা করেছেন (updated_at বদলে গেছে) সেটিতে হাত দেয় না।
 */
async function revisePaper(tx: Tx, seed: PaperSeed) {
  const [first] = await tx
    .insert(appSeeds)
    .values({ key: `${seed.key}@r2` })
    .onConflictDoNothing()
    .returning({ key: appSeeds.key });
  if (!first) return;

  const rows = await tx
    .select({
      position: paperQuestions.position,
      paperId: paperQuestions.paperId,
      id: questions.id,
      topicId: questions.topicId,
      unedited: sql<boolean>`${questions.updatedAt} = ${questions.createdAt}`,
    })
    .from(paperQuestions)
    .innerJoin(papers, eq(papers.id, paperQuestions.paperId))
    .innerJoin(questions, eq(questions.id, paperQuestions.questionId))
    .where(eq(papers.title, nfc(seed.title)));
  const wanted = seed.sections.flatMap((section) => section.questions);
  // প্রশ্ন যোগ বা সরানো হয়ে থাকলে ক্রম আর মেলে না, তখন কিছু বদলানো নিরাপদ নয়
  if (rows.length !== wanted.length) return;

  const subjectIds = new Map((await tx.select().from(subjects)).map((r) => [r.name, r.id]));
  const oldTopics = new Set<number>();
  for (const row of rows) {
    const q = wanted[row.position - 1];
    const subjectId = q && subjectIds.get(nfc(q.subject));
    if (!q || !subjectId || !row.unedited) continue;
    if (row.topicId) oldTopics.add(row.topicId);
    await tx
      .update(questions)
      .set({
        text: nfc(q.text),
        options: q.options.map(nfc),
        correctIndex: q.correctIndex,
        answer: nfc(q.answer),
        explanation: nfc(q.explanation),
        subjectId,
        topicId: await resolveTopic(tx, subjectId, nfc(q.topic), nfc(q.subTopic), true),
      })
      .where(eq(questions.id, row.id));
    await tx
      .update(paperQuestions)
      .set({ marks: q.marks })
      .where(and(eq(paperQuestions.paperId, row.paperId), eq(paperQuestions.questionId, row.id)));
  }

  // ভুল বিষয়ে তৈরি হওয়া টপিকগুলো খালি হলে সরানো (আগে ভেতরেরটি, পরে ওপরেরটি)
  for (let pass = 0; pass < 2; pass++) {
    for (const id of oldTopics) {
      const gone = await tx
        .delete(topics)
        .where(
          and(
            eq(topics.id, id),
            sql`not exists (select 1 from questions where questions.topic_id = ${id})`,
            sql`not exists (select 1 from topics child where child.parent_id = ${id})`,
          ),
        )
        .returning({ parentId: topics.parentId });
      if (gone[0]?.parentId) oldTopics.add(gone[0].parentId);
    }
  }
}

/**
 * ব্যাখ্যার ভাষা ও তথ্য হালনাগাদ করা। প্রশ্ন, অপশন বা উত্তর বদলায় না; অ্যাডমিনের নিজের
 * সম্পাদনা (updated_at বদলেছে) থাকলে সেটিও বাদ দিয়ে থাকে।
 */
async function refreshExplanations(tx: Tx, seed: PaperSeed) {
  const [first] = await tx
    .insert(appSeeds)
    .values({ key: `${seed.key}@r4` })
    .onConflictDoNothing()
    .returning({ key: appSeeds.key });
  if (!first) return;

  const rows = await tx
    .select({
      position: paperQuestions.position,
      id: questions.id,
      unedited: sql<boolean>`${questions.updatedAt} = ${questions.createdAt}`,
    })
    .from(paperQuestions)
    .innerJoin(papers, eq(papers.id, paperQuestions.paperId))
    .innerJoin(questions, eq(questions.id, paperQuestions.questionId))
    .where(eq(papers.title, nfc(seed.title)));
  const wanted = seed.sections.flatMap((section) => section.questions);
  if (rows.length !== wanted.length) return;

  for (const row of rows) {
    const q = wanted[row.position - 1];
    if (!q || !row.unedited) continue;
    await tx
      .update(questions)
      .set({ explanation: nfc(q.explanation) })
      .where(eq(questions.id, row.id));
  }
}

/** অধ্যায়-নোট বসানো (একবারই); ক্যাটাগরি/টপিক না পেলে কিছু করে না */
async function seedNote(tx: Tx, seed: NoteSeed) {
  const [first] = await tx
    .insert(appSeeds)
    .values({ key: seed.key })
    .onConflictDoNothing()
    .returning({ key: appSeeds.key });
  if (!first) return;
  const [subject] = await tx
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.name, nfc(seed.subject)));
  if (!subject) return;
  const topicId = seed.topic
    ? await resolveTopic(tx, subject.id, nfc(seed.topic), "", true)
    : null;
  await tx
    .insert(chapterNotes)
    .values({
      subjectId: subject.id,
      topicId,
      title: nfc(seed.title),
      content: seed.content,
      published: true,
    })
    .onConflictDoNothing();
}
