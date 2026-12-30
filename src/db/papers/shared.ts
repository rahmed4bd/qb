/* সঙ্গে দেওয়া প্রশ্নপত্রগুলোর সাধারণ গঠন */

import type { MathTex } from "../schema";

const SUBJECT = {
  B: "বাংলা ভাষা ও সাহিত্য",
  E: "ইংরেজি",
  G: "গণিত",
  LR: "যৌক্তিক দক্ষতা",
  BD: "বাংলাদেশ বিষয়াবলি",
  IN: "আন্তর্জাতিক বিষয়াবলি",
  IT: "কম্পিউটার ও তথ্যপ্রযুক্তি",
  GM: "গাণিতিক যুক্তি ও মানসিক দক্ষতা",
  S: "সাধারণ বিজ্ঞান",
  GV: "ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা",
  EV: "নৈতিকতা, মূল্যবোধ ও সুশাসন",
};

type Key = keyof typeof SUBJECT;

export type Mcq = [
  text: string,
  options: [string, string, string, string],
  answer: "a" | "b" | "c" | "d" | null, // null = বাতিল-প্রশ্ন (উত্তর অপশনে নেই)
  subject: Key,
  topic: string,
  subTopic: string,
  explanation: string,
  /** গাণিতিক অংশের $...$-সহ ল্যাটেক্স রূপ (ঐচ্ছিক) */
  mathTex?: MathTex,
];

export type Written = [
  text: string,
  answer: string,
  marks: number,
  subject: Key,
  topic: string,
  subTopic: string,
  explanation: string,
];

export const mcq = ([text, options, answer, subject, topic, subTopic, explanation, mathTex]: Mcq) => ({
  type: "mcq" as const,
  text,
  options: options as string[],
  correctIndex: answer === null ? null : ("abcd".indexOf(answer) as number | null),
  answer: "",
  explanation,
  marks: 1,
  subject: SUBJECT[subject],
  topic,
  subTopic,
  ...(mathTex ? { mathTex } : {}),
});

export const written = ([
  text,
  answer,
  marks,
  subject,
  topic,
  subTopic,
  explanation,
]: Written) => ({
  type: "written" as const,
  text,
  options: [] as string[],
  correctIndex: null as number | null,
  answer,
  explanation,
  marks,
  mathTex: undefined as MathTex | undefined,
  subject: SUBJECT[subject],
  topic,
  subTopic,
});

export type PaperSeed = {
  /** app_seeds-এর চিহ্ন; একবার বসলে আর বসে না */
  key: string;
  bank: string;
  title: string;
  instructions: string;
  year: number;
  minutes: number;
  negativeMark: number;
  category: string;
  /** প্রতিটি প্রশ্নের নিচে ‘যেসব পরীক্ষায় এসেছে’ */
  source: string;
  sections: {
    name: string;
    questions: (ReturnType<typeof mcq> | ReturnType<typeof written>)[];
  }[];
};

/** ঢাবি ‘খ’ ইউনিটের প্রশ্নপত্রগুলোর নিয়ম প্রতি বছর একই */
export function duKhaPaper(
  key: string,
  session: string,
  year: number,
  sections: PaperSeed["sections"],
): PaperSeed {
  return {
    key,
    bank: "ঢাবি ‘খ’ প্রশ্নব্যাংক",
    title: `ঢাবি ‘খ’ ইউনিট ভর্তি পরীক্ষা ${session}`,
    instructions:
      "পূর্ণমান ১০০ (MCQ ৬০, লিখিত ৪০)। সময় ১ ঘণ্টা ৩০ মিনিট (MCQ ৪৫ মিনিট, লিখিত ৪৫ মিনিট)। প্রতিটি ভুল MCQ উত্তরের জন্য ০.২৫ নম্বর কাটা যাবে।",
    year,
    minutes: 45,
    negativeMark: 0.25,
    category: "বিশ্ববিদ্যালয় ভর্তি",
    source: `ঢাবি ‘খ’ ইউনিট ভর্তি পরীক্ষা: ${session}`,
    sections,
  };
}
