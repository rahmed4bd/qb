import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export type Role = "admin" | "member";
export type QuestionType = "mcq" | "written";
export type Difficulty = "easy" | "medium" | "hard";
export type QuestionStatus = "published" | "pending" | "rejected";

/**
 * গাণিতিক অংশের ল্যাটেক্স-রূপ; `$...$`-এর ভেতরের অংশ গাণিতিক রাশি হিসেবে
 * KaTeX দিয়ে রেন্ডার হয় (সেটিং চালু থাকলে)। খালি বা না থাকলে প্লেইন লেখাই দেখায়।
 */
export type MathTex = {
  text?: string;
  options?: string[];
  explanation?: string;
};

/** একটি পরীক্ষার প্রশ্নের অনুলিপি। মূল প্রশ্ন পরে বদলালেও পুরোনো ফলাফল ঠিক থাকে। */
export type ExamItem = {
  questionId: number;
  text: string;
  options: string[];
  /** নিল (null) মানে সঠিক উত্তর নেই — যেকোনো দাগানো নম্বর-গণনায় আসে না */
  correctIndex: number | null;
  explanation: string;
  subject: string;
  /** প্রশ্নপত্র থেকে নেওয়া পরীক্ষায় অংশের নাম, যেমন ‘বাংলা’ */
  section?: string;
  mathTex?: MathTex | null;
  chosen: number | null;
};

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<Role>().notNull().default("member"),
  createdAt: createdAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** ক্যাটাগরি (প্রথম স্তর), যেমন ‘বাংলা ভাষা ও সাহিত্য’ */
export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
});

/**
 * সাব-ক্যাটাগরি (parentId খালি) এবং তার ভেতরের টপিক (parentId আছে),
 * যেমন ‘ধ্বনি পরিবর্তন’ এবং তার ভেতরে ‘অপিনিহিতি’।
 */
export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    parentId: integer("parent_id").references((): AnyPgColumn => topics.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    uniqueIndex("topics_root_name_idx")
      .on(t.subjectId, t.name)
      .where(sql`${t.parentId} is null`),
    uniqueIndex("topics_child_name_idx")
      .on(t.parentId, t.name)
      .where(sql`${t.parentId} is not null`),
  ],
);

/** অধ্যায়ভিত্তিক পড়ার নোট — যেমন ‘সমাস’ অধ্যায়ের বিস্তারিত ব্যাকরণ-নোট */
export const chapterNotes = pgTable(
  "chapter_notes",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    /** খালি হলে পুরো ক্যাটাগরির নোট */
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** পরিচ্ছন্ন HTML — শুধুমাত্র অনুমোদিত ট্যাগ */
    content: text("content").notNull(),
    published: boolean("published").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("notes_topic_id_idx").on(t.topicId),
    uniqueIndex("notes_subject_id_idx")
      .on(t.subjectId)
      .where(sql`${t.topicId} is null`),
  ],
);

/** পরীক্ষা, যেমন ‘বিসিএস প্রিলিমিনারি’ */
export const noteRevisions = pgTable(
  "note_revisions",
  {
    id: serial("id").primaryKey(),
    noteId: integer("note_id")
      .notNull()
      .references(() => chapterNotes.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: text("content").notNull(),
    editorId: integer("editor_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("note_revisions_note_idx").on(t.noteId, t.createdAt)],
);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    type: text("type").$type<QuestionType>().notNull(),
    text: text("text").notNull(),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    correctIndex: integer("correct_index"),
    answer: text("answer").notNull().default(""),
    explanation: text("explanation").notNull().default(""),
    /** গাণিতিক অংশের $...$-সহ ল্যাটেক্স রূপ (ঐচ্ছিক) */
    mathTex: jsonb("math_tex").$type<MathTex>(),
    difficulty: text("difficulty").$type<Difficulty>().notNull().default("medium"),
    source: text("source").notNull().default(""),
    year: integer("year"),
    status: text("status").$type<QuestionStatus>().notNull().default("pending"),
    reviewNote: text("review_note").notNull().default(""),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    /** সবচেয়ে ভেতরের স্তর: টপিক থাকলে টপিক, নইলে সাব-ক্যাটাগরি */
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
    authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("questions_subject_idx").on(t.status, t.subjectId),
    index("questions_category_idx").on(t.status, t.categoryId),
    index("questions_topic_idx").on(t.topicId),
    index("questions_author_idx").on(t.authorId),
  ],
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.questionId] })],
);

export const exams = pgTable(
  "exams",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    items: jsonb("items").$type<ExamItem[]>().notNull(),
    negativeMark: doublePrecision("negative_mark").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    deadline: timestamp("deadline", { withTimezone: true }).notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    correct: integer("correct").notNull().default(0),
    wrong: integer("wrong").notNull().default(0),
    score: doublePrecision("score").notNull().default(0),
  },
  (t) => [index("exams_user_idx").on(t.userId, t.startedAt)],
);

/** সংযুক্ত Google Sheet বা Doc, যা থেকে বারবার প্রশ্ন আনা যায় */
export type DocKind = "sheet" | "doc" | "drive";

export const sources = pgTable("sources", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  kind: text("kind").$type<DocKind>().notNull(),
  exportUrl: text("export_url").notNull(),
  // ফাইলে ক্যাটাগরি বা পরীক্ষা লেখা না থাকলে এগুলো বসে
  subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
  topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  lastCount: integer("last_count").notNull().default(0),
  createdAt: createdAt(),
});

/** একটি নির্দিষ্ট পরীক্ষার প্রশ্নপত্র; একই bank নামের প্রশ্নপত্রগুলো মিলে একটি প্রশ্নব্যাংক */
export const papers = pgTable("papers", {
  id: serial("id").primaryKey(),
  bank: text("bank").notNull(),
  title: text("title").notNull().unique(),
  instructions: text("instructions").notNull().default(""),
  year: integer("year"),
  minutes: integer("minutes").notNull().default(45),
  negativeMark: doublePrecision("negative_mark").notNull().default(0.25),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/** প্রশ্নপত্রে কোন প্রশ্ন কোন অংশে, কত নম্বরে। একই প্রশ্ন একাধিক প্রশ্নপত্রে থাকতে পারে। */
export const paperQuestions = pgTable(
  "paper_questions",
  {
    paperId: integer("paper_id")
      .notNull()
      .references(() => papers.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    section: text("section").notNull().default(""),
    position: integer("position").notNull(),
    marks: doublePrecision("marks").notNull().default(1),
  },
  (t) => [
    primaryKey({ columns: [t.paperId, t.questionId] }),
    index("paper_questions_question_idx").on(t.questionId),
  ],
);

/** সঙ্গে দেওয়া প্রশ্নপত্র একবারই বসে; অ্যাডমিন মুছে ফেললে আর ফিরে আসে না */
export const appSeeds = pgTable("app_seeds", {
  key: text("key").primaryKey(),
  appliedAt: createdAt(),
});

/** অ্যাডমিন-বিল্ডারে বাছাই করা কাস্টম প্রশ্ন-সেট — শেয়ার + মক-পরীক্ষার ভিত্তি */
export const questionSets = pgTable("question_sets", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  /** শেয়ার-লিঙ্কের র্যান্ডম টোকেন: /sets/[slug] */
  slug: text("slug").notNull().unique(),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: createdAt(),
});

export const questionSetItems = pgTable(
  "question_set_items",
  {
    setId: integer("set_id")
      .notNull()
      .references(() => questionSets.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.setId, t.questionId] }),
    index("question_set_items_pos_idx").on(t.setId, t.position),
  ],
);

/** AI-সত্যায়ন-ফল: প্রতি প্রশ্নের অনলাইন-যাচাইয়ের রেকর্ড (একাধিক চেক থাকতে পারে) */
export const questionChecks = pgTable(
  "question_checks",
  {
    id: serial("id").primaryKey(),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    /** match | disagree | uncertain */
    verdict: text("verdict").notNull(),
    /** appeared | not_found | uncertain — প্রশ্নটি নামকৃত পরীক্ষায় আসলেই এসেছিল কিনা */
    authenticity: text("authenticity").notNull().default("uncertain"),
    authenticityNote: text("authenticity_note").notNull().default(""),
    /** বানান/স্পেস-সমস্যার তালিকা: { where, issue } */
    issues: jsonb("issues").notNull().default([]),
    /** AI-র নিজস্ব সোর্স-সহ ব্যাখ্যা (অ্যাডমিন পছন্দ করলে প্রশ্নে অ্যাড হয়) */
    aiExplanation: text("ai_explanation").notNull().default(""),
    aiAnswer: text("ai_answer").notNull().default(""),
    reason: text("reason").notNull().default(""),
    sources: jsonb("sources").notNull().default([]),
    provider: text("provider").notNull().default(""),
    model: text("model").notNull().default(""),
    searched: boolean("searched").notNull().default(false),
    explanationOk: boolean("explanation_ok").notNull().default(true),
    /** অ্যাডমিন দেখে ব্যবস্থা নিয়েছেন কিনা */
    resolved: boolean("resolved").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("question_checks_question_idx").on(t.questionId),
    index("question_checks_created_idx").on(t.createdAt),
  ],
);

/** অ্যাডমিন-নোটিফিকেশন (AI-সত্যায়নের অমিলসহ অন্য ঘটনা) */
export const adminNotifications = pgTable("admin_notifications", {
  id: serial("id").primaryKey(),
  /** verify_mismatch | … (ভবিষ্যতে আরও) */
  kind: text("kind").notNull().default("verify_mismatch"),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  link: text("link").notNull().default(""),
  read: boolean("read").notNull().default(false),
  createdAt: createdAt(),
});
