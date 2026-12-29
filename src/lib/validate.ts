import type { Difficulty, QuestionType } from "@/db/schema";
import { cleanText, toAsciiDigits } from "@/lib/format";

export type QuestionInput = {
  type: QuestionType;
  text: string;
  options: string[];
  correctIndex: number | null;
  answer: string;
  explanation: string;
  /** সাব-ক্যাটাগরি ও তার ভেতরের টপিকের নাম */
  topic: string;
  subTopic: string;
  difficulty: Difficulty;
  source: string;
  year: number | null;
  subjectId: number;
  categoryId: number;
};

type Result =
  | { data: QuestionInput; errors: null }
  | { data: null; errors: Record<string, string> };

const cleanName = (value: unknown) => cleanText(value).replace(/\s+/g, " ").slice(0, 80);

/** ফর্ম ও CSV ইমপোর্ট, দুই জায়গাতেই একই নিয়মে প্রশ্ন যাচাই হয়। */
export function validateQuestion(
  raw: Record<string, unknown>,
  known: { subjectIds: Set<number>; categoryIds: Set<number> },
): Result {
  const errors: Record<string, string> = {};
  const type: QuestionType = raw.type === "written" ? "written" : "mcq";

  const text = cleanText(raw.text);
  if (text.length < 3) errors.text = "প্রশ্নটি লিখুন।";
  else if (text.length > 3000) errors.text = "প্রশ্নটি ৩০০০ অক্ষরের মধ্যে রাখুন।";

  let options: string[] = [];
  let correctIndex: number | null = null;
  let answer = "";

  if (type === "mcq") {
    options = (Array.isArray(raw.options) ? raw.options : []).slice(0, 5).map(cleanText);
    if (options.length === 5 && !options[4]) options.pop();
    if (options.length < 4 || options.some((o) => !o)) {
      errors.options = "ক, খ, গ ও ঘ, চারটি অপশনই লিখুন।";
    } else if (new Set(options).size !== options.length) {
      errors.options = "দুটি অপশন একই রকম হয়ে গেছে।";
    } else if (options.some((o) => o.length > 500)) {
      errors.options = "প্রতিটি অপশন ৫০০ অক্ষরের মধ্যে রাখুন।";
    }
    const index = raw.correctIndex;
    if (
      typeof index === "number" &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < options.length
    ) {
      correctIndex = index;
    } else {
      errors.correctIndex = "কোন অপশনটি সঠিক, সেটি বেছে দিন।";
    }
  } else {
    answer = cleanText(raw.answer);
    if (!answer) errors.answer = "উত্তরটি লিখুন।";
    else if (answer.length > 10000) errors.answer = "উত্তরটি ১০,০০০ অক্ষরের মধ্যে রাখুন।";
  }

  const subjectId = Number(raw.subjectId);
  if (!known.subjectIds.has(subjectId)) errors.subjectId = "ক্যাটাগরি বেছে নিন।";
  const categoryId = Number(raw.categoryId);
  if (!known.categoryIds.has(categoryId)) errors.categoryId = "পরীক্ষা বেছে নিন।";

  let topic = cleanName(raw.topic);
  let subTopic = cleanName(raw.subTopic);
  if (!topic) {
    topic = subTopic;
    subTopic = "";
  }

  const difficulty: Difficulty =
    raw.difficulty === "easy" || raw.difficulty === "hard" ? raw.difficulty : "medium";

  let year: number | null = null;
  const yearText = toAsciiDigits(cleanText(String(raw.year ?? "")));
  if (yearText) {
    year = /^\d{4}$/.test(yearText) ? Number(yearText) : NaN;
    if (!(year >= 1900 && year <= new Date().getFullYear() + 1)) {
      errors.year = "চার অঙ্কের সঠিক সাল লিখুন, যেমন ২০২৪।";
    }
  }

  if (Object.keys(errors).length > 0) return { data: null, errors };
  return {
    errors: null,
    data: {
      type,
      text,
      options,
      correctIndex,
      answer,
      explanation: cleanText(raw.explanation).slice(0, 10000),
      topic,
      subTopic,
      difficulty,
      source: cleanText(raw.source).slice(0, 1000),
      year,
      subjectId,
      categoryId,
    },
  };
}

export function validateCredentials(raw: Record<string, unknown>, needName: boolean) {
  const fields: Record<string, string> = {};
  const name = cleanText(raw.name).slice(0, 80);
  const email = cleanText(raw.email).toLowerCase();
  const password = typeof raw.password === "string" ? raw.password : "";
  if (needName && name.length < 2) fields.name = "আপনার নাম লিখুন।";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    fields.email = "সঠিক ইমেইল লিখুন, যেমন name@example.com";
  }
  if (password.length < 8) fields.password = "পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।";
  else if (password.length > 200) fields.password = "পাসওয়ার্ডটি বেশি লম্বা।";
  return { name, email, password, fields, valid: Object.keys(fields).length === 0 };
}
