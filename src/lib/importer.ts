import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { questions, sources, topics } from "@/db/schema";
import { looksLikeTable, matchAnswer, parseDifficulty, parseTable } from "@/lib/csv";
import { parseDocQuestions, type ImportItem, type Problem } from "@/lib/docparser";
import { bn, cleanText, pathText, questionKey } from "@/lib/format";
import { fetchGoogleDoc } from "@/lib/gdocs";
import { ApiError } from "@/lib/http";
import { addToPaper } from "@/lib/papers";
import { getTaxonomy, resolveTopic } from "@/lib/taxonomy";
import { validateQuestion, type QuestionInput } from "@/lib/validate";

const MAX_ROWS = 2000;
const PREVIEW = 50;

/** লেখা বা ফাইলে ক্যাটাগরি/পরীক্ষা না থাকলে যা বসবে */
export type ImportDefaults = {
  subjectId?: number;
  topic: string;
  subTopic: string;
  categoryId?: number;
};

export type PreviewQuestion = {
  row: number;
  text: string;
  options: string[];
  correctIndex: number | null;
  answer: string;
  path: string;
  category: string;
  source: string;
};

export type ImportResult = {
  ready: number;
  imported: number;
  /** আগেই প্রশ্নব্যাংকে ছিল, তাই নতুন করে না লিখে প্রশ্নপত্রে যুক্ত */
  linked: number;
  skipped: number;
  problems: Problem[];
  preview: PreviewQuestion[];
  /** যেসব সাব-ক্যাটাগরি বা টপিক আগে ছিল না, তাই নতুন তৈরি হবে */
  newTopics: string[];
};

/** প্রতিটি কলামের একাধিক নাম চলে, তাই পুরোনো নমুনা ফাইলও কাজ করে */
const COLUMNS = {
  type: ["ধরন", "type"],
  category: ["পরীক্ষা", "exam"],
  subject: ["ক্যাটাগরি", "বিষয়", "category", "subject"],
  subcat: ["সাব-ক্যাটাগরি", "সাব ক্যাটাগরি", "sub-category", "subcategory"],
  topic: ["টপিক", "অধ্যায়", "topic", "chapter"],
  subtopic: ["সাব-টপিক", "সাবটপিক", "sub-topic", "subtopic"],
  text: ["প্রশ্ন", "question"],
  correct: ["সঠিক উত্তর", "উত্তর", "answer"],
  explanation: ["ব্যাখ্যা", "সমাধান", "explanation"],
  difficulty: ["কঠিনতা", "difficulty"],
  year: ["সাল", "year"],
  source: ["যেসব পরীক্ষায় এসেছে", "উৎস", "source"],
};

function tableToItems(text: string, defaults: ImportDefaults) {
  const table = parseTable(text);
  const header = (table[0] ?? []).map((h) => h.toLowerCase());
  const col = (names: string[]) =>
    names.map((n) => header.indexOf(cleanText(n))).find((i) => i >= 0) ?? -1;
  const at = Object.fromEntries(
    Object.entries(COLUMNS).map(([key, names]) => [key, col(names)]),
  ) as Record<keyof typeof COLUMNS, number>;

  const missing = [
    at.text < 0 && "প্রশ্ন",
    at.subject < 0 && !defaults.subjectId && "ক্যাটাগরি",
    at.category < 0 && !defaults.categoryId && "পরীক্ষা",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new ApiError(
      422,
      `প্রথম সারিতে এই কলামগুলো পাওয়া যায়নি: ${missing.join(", ")}। নমুনা ফাইলটি নামিয়ে সেটিতেই লিখুন, অথবা ওপরে ক্যাটাগরি ও পরীক্ষা বেছে দিন।`,
    );
  }

  const optionCols = ["ক", "খ", "গ", "ঘ", "ঙ"].map((letter) => col([letter]));
  const items: ImportItem[] = [];
  const problems: Problem[] = [];
  table.slice(1).forEach((cells, i) => {
    if (cells.every((c) => !c)) return;
    const row = i + 2;
    const get = (index: number) => (index >= 0 ? (cells[index] ?? "") : "");
    const question = get(at.text);
    if (!question) {
      problems.push({ row, message: "প্রশ্নের ঘরটি খালি।" });
      return;
    }
    const written = ["লিখিত", "written", "cq"].includes(get(at.type).toLowerCase());
    const options = optionCols.map(get);
    const subcat = get(at.subcat);
    items.push({
      row,
      raw: {
        type: written ? "written" : "mcq",
        text: question,
        options,
        correctIndex: matchAnswer(get(at.correct), options),
        answer: get(at.correct),
        explanation: get(at.explanation),
        subject: get(at.subject),
        topic: subcat || get(at.topic),
        subTopic: subcat ? get(at.topic) || get(at.subtopic) : get(at.subtopic),
        category: get(at.category),
        difficulty: parseDifficulty(get(at.difficulty)),
        year: get(at.year),
        source: get(at.source),
      },
    });
  });
  return { items, problems };
}

/** লেখা পড়া, যাচাই, আগে থাকা প্রশ্ন বাদ, এবং commit হলে প্রশ্নব্যাংকে যোগ করা */
export async function importQuestions(input: {
  text: string;
  defaults: ImportDefaults;
  adminId: number;
  commit: boolean;
  table?: boolean;
  /** দিলে প্রশ্নগুলো এই প্রশ্নপত্রেও বসে, লেখার ক্রমে */
  paper?: { id: number; section: string };
}): Promise<ImportResult> {
  const { text, defaults, adminId, commit, paper } = input;
  const taxonomy = await getTaxonomy();
  const subjectByName = new Map(taxonomy.subjects.map((s) => [s.name, s]));
  const subjectById = new Map(taxonomy.subjects.map((s) => [s.id, s]));
  const categoryByName = new Map(taxonomy.categories.map((c) => [c.name, c.id]));
  const categoryName = new Map(taxonomy.categories.map((c) => [c.id, c.name]));
  const known = {
    subjectIds: new Set(subjectById.keys()),
    categoryIds: new Set(categoryName.keys()),
  };

  const { items, problems } =
    (input.table ?? looksLikeTable(text))
      ? tableToItems(text, defaults)
      : parseDocQuestions(text, new Set(subjectByName.keys()));
  if (items.length === 0 && problems.length === 0) {
    throw new ApiError(
      422,
      "কোনো প্রশ্ন পাওয়া যায়নি। প্রতিটি প্রশ্নের নিচে ক, খ, গ, ঘ অপশন এবং ‘উত্তর: ক’ লেখা আছে কি না দেখুন।",
    );
  }
  if (items.length > MAX_ROWS) {
    throw new ApiError(422, `একবারে সর্বোচ্চ ${bn(MAX_ROWS)}টি প্রশ্ন দেওয়া যায়। ভাগ করে দিন।`);
  }

  const valid: { row: number; data: QuestionInput }[] = [];
  const seen = new Set<string>();
  for (const { row, raw } of items) {
    const subjectId = raw.subject ? subjectByName.get(raw.subject)?.id : defaults.subjectId;
    const categoryId = raw.category ? categoryByName.get(raw.category) : defaults.categoryId;
    // ডিফল্ট সাব-ক্যাটাগরি শুধু ডিফল্ট ক্যাটাগরির প্রশ্নেই বসে
    const useDefault = !raw.topic && !!subjectId && subjectId === defaults.subjectId;
    const { data, errors } = validateQuestion(
      {
        ...raw,
        subjectId,
        categoryId,
        topic: useDefault ? defaults.topic : raw.topic,
        subTopic: useDefault ? defaults.subTopic : raw.subTopic,
      },
      known,
    );
    if (errors) {
      if (errors.subjectId) {
        errors.subjectId = raw.subject
          ? `‘${raw.subject}’ নামে কোনো ক্যাটাগরি নেই।`
          : "ক্যাটাগরি লেখা নেই, ওপরে বেছে দিন।";
      }
      if (errors.categoryId) {
        errors.categoryId = raw.category
          ? `‘${raw.category}’ নামে কোনো পরীক্ষা নেই।`
          : "পরীক্ষা লেখা নেই, ওপরে বেছে দিন।";
      }
      problems.push({ row, message: Object.values(errors).join(" ") });
    } else if (seen.has(questionKey(data.text, data.options))) {
      problems.push({ row, message: "এই প্রশ্নটি এখানে আগেও একবার আছে।" });
    } else {
      seen.add(questionKey(data.text, data.options));
      valid.push({ row, data });
    }
  }

  const existing = new Map<string, number>();
  if (valid.length > 0) {
    const rows = await db
      .select({ id: questions.id, text: questions.text, options: questions.options })
      .from(questions)
      .where(inArray(questions.text, [...new Set(valid.map(({ data }) => data.text))]));
    rows.forEach((r) => existing.set(questionKey(r.text, r.options), r.id));
  }
  const fresh = valid.filter(({ row, data }) => {
    if (!existing.has(questionKey(data.text, data.options))) return true;
    if (!paper) problems.push({ row, message: "এই প্রশ্নটি প্রশ্নব্যাংকে আগেই আছে।" });
    return false;
  });
  const reused = paper ? valid.length - fresh.length : 0;
  let linked = 0;
  problems.sort((a, b) => a.row - b.row);

  const newTopics = new Set<string>();
  for (const { data } of fresh) {
    if (!data.topic) continue;
    const subject = subjectById.get(data.subjectId);
    const topic = subject?.topics.find((t) => t.name === data.topic);
    const found = topic && (!data.subTopic || topic.children.some((c) => c.name === data.subTopic));
    if (!found) newTopics.add(pathText({ subject: subject?.name ?? "", ...data }));
  }

  if (commit && (fresh.length > 0 || reused > 0)) {
    await db.transaction(async (tx) => {
      const ids = new Map<string, number | null>();
      const rows = [];
      for (const { data } of fresh) {
        const { topic, subTopic, ...values } = data;
        const key = JSON.stringify([data.subjectId, topic, subTopic]);
        if (!ids.has(key)) {
          ids.set(key, await resolveTopic(tx, data.subjectId, topic, subTopic, true));
        }
        rows.push({
          ...values,
          topicId: ids.get(key) ?? null,
          status: "published" as const,
          authorId: adminId,
        });
      }
      const created = new Map<string, number>();
      for (let i = 0; i < rows.length; i += 500) {
        const added = await tx
          .insert(questions)
          .values(rows.slice(i, i + 500))
          .returning({ id: questions.id, text: questions.text, options: questions.options });
        added.forEach((r) => created.set(questionKey(r.text, r.options), r.id));
      }
      if (paper) {
        const order = valid.map(({ data }) => {
          const key = questionKey(data.text, data.options);
          return (created.get(key) ?? existing.get(key))!;
        });
        const added = await addToPaper(tx, paper.id, paper.section, order);
        linked = added - fresh.length;
      }
    });
  }

  return {
    ready: fresh.length + reused,
    imported: commit ? fresh.length : 0,
    linked: commit ? linked : 0,
    skipped: problems.length,
    problems: problems.slice(0, 100),
    newTopics: [...newTopics].slice(0, 50),
    preview: (paper ? valid : fresh).slice(0, PREVIEW).map(({ row, data }) => ({
      row,
      text: data.text,
      options: data.options,
      correctIndex: data.correctIndex,
      answer: data.answer,
      path: pathText({ subject: subjectById.get(data.subjectId)?.name ?? "", ...data }),
      category: categoryName.get(data.categoryId) ?? "",
      source: data.source,
    })),
  };
}

export function readDefaults(body: Record<string, unknown>): ImportDefaults {
  return {
    subjectId: Number(body.subjectId) || undefined,
    categoryId: Number(body.categoryId) || undefined,
    topic: cleanText(body.topic),
    subTopic: cleanText(body.subTopic),
  };
}

/** সংযুক্ত শিট বা ডক থেকে নতুন প্রশ্ন আনা; আগে আসা প্রশ্ন দ্বিতীয়বার আসে না */
export async function syncSource(id: number, adminId: number): Promise<ImportResult> {
  const [source] = await db.select().from(sources).where(eq(sources.id, id));
  if (!source) throw new ApiError(404, "সংযোগটি খুঁজে পাওয়া যায়নি।");
  let names = { topic: "", subTopic: "" };
  if (source.topicId) {
    const [topic] = await db.select().from(topics).where(eq(topics.id, source.topicId));
    if (topic?.parentId) {
      const [root] = await db.select().from(topics).where(eq(topics.id, topic.parentId));
      names = { topic: root.name, subTopic: topic.name };
    } else if (topic) names = { topic: topic.name, subTopic: "" };
  }
  const result = await importQuestions({
    text: await fetchGoogleDoc(source.exportUrl),
    table: source.kind === "sheet" ? true : undefined,
    defaults: {
      subjectId: source.subjectId ?? undefined,
      categoryId: source.categoryId ?? undefined,
      ...names,
    },
    adminId,
    commit: true,
  });
  await db
    .update(sources)
    .set({ lastSyncAt: new Date(), lastCount: result.imported })
    .where(eq(sources.id, id));
  return result;
}
