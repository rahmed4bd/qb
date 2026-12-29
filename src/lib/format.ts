import type { Difficulty, QuestionStatus } from "@/db/schema";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ"];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "সহজ",
  medium: "মাঝারি",
  hard: "কঠিন",
};

export const STATUS_LABEL: Record<QuestionStatus, string> = {
  published: "প্রকাশিত",
  pending: "যাচাইয়ের অপেক্ষায়",
  rejected: "ফেরত এসেছে",
};

/** ইংরেজি অঙ্ককে বাংলা অঙ্কে রূপান্তর */
export function bn(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

/** বাংলা অঙ্ককে ইংরেজি অঙ্কে রূপান্তর (ফর্ম ও CSV ইনপুটের জন্য) */
export function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/** NFC করলে ‘য়’, ‘ড়’-এর দুই রকম এনকোডিং এক হয়ে যায়, নইলে সার্চে মেলে না। */
export function cleanText(value: unknown): string {
  return typeof value === "string" ? value.normalize("NFC").replace(/\r\n/g, "\n").trim() : "";
}

/** ‘বাংলা ভাষা ও সাহিত্য / ধ্বনি পরিবর্তন / অপিনিহিতি’ */
export function pathText(q: { subject: string; topic: string; subTopic: string }): string {
  return [q.subject, q.topic, q.subTopic].filter(Boolean).join(" / ");
}

/**
 * প্রশ্ন চেনার চিহ্ন। শুধু লেখা মিলিয়ে নয়, অপশনসহ: প্রশ্নপত্রে ‘Choose the correct sentence.’
 * আলাদা আলাদা অপশনে একাধিকবার থাকে।
 */
export function questionKey(text: string, options: string[]): string {
  return JSON.stringify([text, ...options]);
}

export function formatScore(value: number): string {
  return bn(Number(value.toFixed(2)));
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("bn-BD", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
