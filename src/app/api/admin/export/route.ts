import { asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { categories, questions, subjects, topics } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { CSV_HEADERS, toCsv } from "@/lib/csv";
import { DIFFICULTY_LABEL, LETTERS } from "@/lib/format";
import { handle } from "@/lib/http";

const TEMPLATE = [
  [
    "MCQ", "ব্যাংক নিয়োগ", "বাংলা ভাষা ও সাহিত্য", "ধ্বনি পরিবর্তন", "অপিনিহিতি",
    "‘সত্য > সইত্য’ কোন ধরনের ধ্বনি পরিবর্তন?", "সমীভবন", "বিষমীভবন", "সম্প্রকর্ষ", "অপিনিহিতি", "",
    "ঘ", "যুক্ত ব্যঞ্জনধ্বনির আগে ‘ই’ উচ্চারিত হয়েছে।", "মাঝারি", "",
    "সমন্বিত ৮ ব্যাংক, অফিসার (সাধারণ), বাংলা: ২০২৬",
  ],
  [
    "লিখিত", "এসএসসি", "সাধারণ বিজ্ঞান", "কোষ", "", "কোষ কাকে বলে?", "", "", "", "", "",
    "জীবদেহের গঠন ও কাজের একককে কোষ বলে।", "", "সহজ", "", "",
  ],
];

export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const template = new URL(req.url).searchParams.has("template");
  let rows: (string | number | null)[][] = TEMPLATE;
  if (!template) {
    const parent = alias(topics, "parent_topic");
    const all = await db
      .select({
        q: questions,
        subject: subjects.name,
        category: categories.name,
        topic: topics.name,
        parent: parent.name,
      })
      .from(questions)
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .innerJoin(categories, eq(categories.id, questions.categoryId))
      .leftJoin(topics, eq(topics.id, questions.topicId))
      .leftJoin(parent, eq(parent.id, topics.parentId))
      .orderBy(asc(questions.id));
    rows = all.map(({ q, subject, category, topic, parent }) => [
      q.type === "mcq" ? "MCQ" : "লিখিত",
      category,
      subject,
      parent ?? topic,
      parent ? topic : "",
      q.text,
      ...Array.from({ length: 5 }, (_, i) => q.options[i] ?? ""),
      q.type === "mcq" ? LETTERS[q.correctIndex ?? 0] : q.answer,
      q.explanation,
      DIFFICULTY_LABEL[q.difficulty],
      q.year,
      q.source,
    ]);
  }
  return new Response(toCsv([CSV_HEADERS, ...rows]), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="qb-${template ? "template" : "backup"}.csv"`,
      "cache-control": "no-store",
    },
  });
});
