import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { questions, questionSetItems, questionSets, subjects, topics } from "@/db/schema";

/**
 * কারিকুলাম-রুট-টপিক (নতুন ২২-চ্যাপ্টার-ট্রি) — বিল্ডারে শুধু এগুলোই দেখানো হয়,
 * লিগ্যাসি ফ্ল্যাট-টপিক (একক 'সন্ধি', 'Preposition' ইত্যাদি) বাদ।
 */
export const CURRICULUM: { subjectId: number; roots: string[] }[] = [
  { subjectId: 15, roots: ["ব্যাকরণ", "সাহিত্য"] },
  { subjectId: 16, roots: ["Grammar", "Vocabulary", "Literature"] },
  {
    subjectId: 18,
    roots: ["ইতিহাস", "মুক্তিযুদ্ধ ও ভাষা আন্দোলন", "রাষ্ট্র ও প্রশাসন", "অর্থনীতি ও উন্নয়ন", "ভূগোল ও পরিবহন", "সংস্কৃতি ও ক্রীড়া"],
  },
  {
    subjectId: 19,
    roots: ["জাতিসংঘ ও সংস্থা", "অর্থনীতি ও বাণিজ্য", "ভূরাজনীতি ও সংঘাত", "জলবায়ু ও পরিবেশ", "ভূগোল ও ইতিহাস"],
  },
  { subjectId: 20, roots: ["সাধারণ বিজ্ঞান"] },
  { subjectId: 21, roots: ["কম্পিউটার ও তথ্যপ্রযুক্তি"] },
  { subjectId: 23, roots: ["গাণিতিক যুক্তি", "মানসিক দক্ষতা"] },
  { subjectId: 24, roots: ["ভূগোল ও দুর্যোগ"] },
  { subjectId: 25, roots: ["নৈতিকতা ও সুশাসন"] },
];

/** শেয়ার-লিঙ্কের র্যান্ডম স্লাগ (কোলিশনে রিরাইটেন-ইউনিক-কনস্ট্রেইন্ট রক্ষা) */
export const newSlug = () => {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 14);
};

export type SetSummary = {
  id: number;
  title: string;
  description: string | null;
  slug: string;
  size: number;
  createdAt: Date;
};

export async function listSets(): Promise<SetSummary[]> {
  const rows = await db
    .select({
      id: questionSets.id,
      title: questionSets.title,
      description: questionSets.description,
      slug: questionSets.slug,
      createdAt: questionSets.createdAt,
      size: sql<number>`(select count(*)::int from ${questionSetItems} where ${questionSetItems.setId} = ${questionSets.id})`,
    })
    .from(questionSets)
    .orderBy(asc(questionSets.id));
  return rows;
}

export type SetQuestion = {
  id: number;
  text: string;
  options: string[];
  correctIndex: number | null;
  explanation: string;
  mathTex: typeof questions.$inferSelect["mathTex"];
  subject: string;
  topic: string | null;
  position: number;
};

/** শেয়ার-পাতার জন্য: স্লাগ-ধরে সেট + ক্রমবদ্ধ প্রশ্ন */
export async function getSetBySlug(slug: string) {
  const [set] = await db.select().from(questionSets).where(eq(questionSets.slug, slug)).limit(1);
  if (!set) return null;
  const rows = await db
    .select({
      id: questions.id,
      text: questions.text,
      options: questions.options,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      mathTex: questions.mathTex,
      subject: subjects.name,
      topic: topics.name,
      position: questionSetItems.position,
    })
    .from(questionSetItems)
    .innerJoin(questions, eq(questions.id, questionSetItems.questionId))
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(topics, eq(topics.id, questions.topicId))
    .where(eq(questionSetItems.setId, set.id))
    .orderBy(asc(questionSetItems.position));
  const qs: SetQuestion[] = rows;
  return { set, questions: qs };
}

/** মক-পরীক্ষার জন্য সেট-প্রশ্নের সরল তালিকা */
export async function getSetQuestions(setId: number) {
  return db
    .select({
      id: questions.id,
      text: questions.text,
      options: questions.options,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      mathTex: questions.mathTex,
      subject: subjects.name,
    })
    .from(questionSetItems)
    .innerJoin(questions, eq(questions.id, questionSetItems.questionId))
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .where(eq(questionSetItems.setId, setId))
    .orderBy(asc(questionSetItems.position));
}

export async function getSetById(id: number) {
  const [set] = await db.select().from(questionSets).where(eq(questionSets.id, id)).limit(1);
  return set ?? null;
}
