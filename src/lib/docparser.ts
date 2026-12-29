import { matchAnswer, parseDifficulty } from "@/lib/csv";
import { LETTERS, bn, cleanText, toAsciiDigits } from "@/lib/format";

/** ফাইল বা লেখা থেকে পাওয়া একটি প্রশ্ন; যাচাই এখনো বাকি */
export type ImportRaw = {
  type: "mcq" | "written";
  text: string;
  options: string[];
  correctIndex: number | null;
  answer: string;
  explanation: string;
  /** ক্যাটাগরি, সাব-ক্যাটাগরি, টপিক ও পরীক্ষার নাম, যেমন লেখা আছে */
  subject: string;
  topic: string;
  subTopic: string;
  category: string;
  difficulty: string;
  year: string;
  source: string;
};
export type ImportItem = { row: number; raw: ImportRaw };
export type Problem = { row: number; message: string };

type Field =
  | "answer"
  | "explanation"
  | "subject"
  | "subcat"
  | "topic"
  | "subtopic"
  | "category"
  | "source"
  | "year"
  | "difficulty";

const nfc = (s: string) => s.normalize("NFC");

/*
 * লেবেলের পরে কোলন (: বা ঃ) কিংবা দুই পাশে ফাঁকাসহ ড্যাশ থাকতেই হবে। নইলে
 * ‘উত্তর আমেরিকার বৃহত্তম দেশ কোনটি?’ প্রশ্নটিও উত্তরের লেবেল মনে হতো।
 */
const DELIMITER = "\\s*(?:[:ঃ]|\\s[-–—]\\s)\\s*";
const LABELS = (
  [
    ["answer", "(?:সঠিক\\s*)?উত্তর|উ|ans(?:wer)?|correct(?:\\s*answer)?"],
    ["explanation", "ব্যাখ্যা|সমাধান|বিশ্লেষণ|explanation|solution"],
    ["subcat", "(?:সাব|উপ)\\s*-?\\s*ক্যাটাগরি|sub\\s*-?\\s*category"],
    ["subject", "ক্যাটাগরি|বিষয়|category|subject"],
    ["subtopic", "সাব\\s*-?\\s*টপিক|sub\\s*-?\\s*topic"],
    ["topic", "টপিক|অধ্যায়|topic|chapter"],
    ["category", "পরীক্ষা|exam"],
    ["source", "যেসব\\s+পরীক্ষায়\\s+[^:ঃ]{0,30}|উৎস|source"],
    ["year", "সাল|year"],
    ["difficulty", "কঠিনতা|difficulty|level"],
  ] as [Field, string][]
).map(([field, names]): [Field, RegExp] => [
  field,
  new RegExp(`^(?:${nfc(names)})${DELIMITER}(.*)$`, "iu"),
]);
const ENGLISH_ANSWER = /^ans(?:wer)?\s*[.)]\s*(.*)$/iu;

/** একই লাইনের ভেতরে থাকা ‘উত্তর:’ বা ‘ব্যাখ্যা:’ আলাদা লাইনে নেওয়ার জন্য */
const INLINE_LABEL = new RegExp(
  nfc("(?<!সঠিক)\\s+(?=(?:(?:সঠিক\\s*)?উত্তর|উ|ব্যাখ্যা|ans(?:wer)?)\\s*[:ঃ])"),
  "iu",
);

function labelOf(line: string): { field: Field; value: string } | null {
  for (const [field, pattern] of LABELS) {
    const m = pattern.exec(line);
    if (m) return { field, value: cleanText(m[1]) };
  }
  const m = ENGLISH_ANSWER.exec(line);
  return m ? { field: "answer", value: cleanText(m[1]) } : null;
}

/** ‘১।’, ‘1.’, ‘(১)’, ‘প্রশ্ন ১:’; তবে ‘১.৫ এর ২০%’ বা ‘10-এর’ ক্রমিক নয় */
const NUMBER_FORMS = [
  /^\(\s*([0-9০-৯]{1,4})\s*\)\s*/u,
  /^([0-9০-৯]{1,4})\s*[.।):](?![0-9০-৯])\s*/u,
  /^([0-9০-৯]{1,4})\/\s+/u,
  new RegExp(nfc("^(?:প্রশ্ন|question|q)\\s*[-–]?\\s*([0-9০-৯]{1,4})?\\s*[.।):ঃ]\\s*"), "iu"),
];

function numberOf(line: string): { value: number | null; rest: string } | null {
  for (const form of NUMBER_FORMS) {
    const m = form.exec(line);
    if (m) {
      const value = m[1] ? Number(toAsciiDigits(m[1])) : null;
      return { value, rest: line.slice(m[0].length) };
    }
  }
  return null;
}

type Mark = { start: number; end: number };

/** নির্দিষ্ট একটি অপশনের চিহ্ন খোঁজা: ‘ক)’, ‘(ক)’, ‘ক.’, ‘ক - ’ */
function findMark(line: string, letter: string, from: number): Mark | null {
  const pattern = new RegExp(
    `(^|\\s)(?:[(\\[]\\s*${letter}\\s*[)\\]]|${letter}\\s*[).।:ঃ]|${letter}\\s+[-–]\\s)\\s*`,
    "giu",
  );
  pattern.lastIndex = from;
  const m = pattern.exec(line);
  return m ? { start: m.index + m[1].length, end: m.index + m[0].length } : null;
}

const SCRIPTS = [LETTERS, ["a", "b", "c", "d", "e"]];

/** first-তম অপশন থেকে শুরু করে ক্রম মিলিয়ে (ক, খ, গ…) একই লাইনের সব অপশন আলাদা করা */
function readOptions(line: string, first: number, atStart: boolean) {
  for (const letters of SCRIPTS) {
    if (first >= letters.length) continue;
    let mark = findMark(line, letters[first], 0);
    if (!mark || (atStart && mark.start !== 0)) continue;
    const before = cleanText(line.slice(0, mark.start));
    const options: string[] = [];
    for (let i = first; mark; i++) {
      const next: Mark | null =
        i + 1 < letters.length ? findMark(line, letters[i + 1], mark.end) : null;
      options.push(cleanText(line.slice(mark.end, next?.start)));
      mark = next;
    }
    return { before, options };
  }
  return null;
}

type Draft = {
  row: number;
  number: number | null;
  text: string[];
  options: string[];
  answer: string[] | null;
  explanation: string[];
  fields: Partial<Record<Field, string>>;
  path: string[] | null;
  mode: "text" | "answer" | "explanation";
  /** প্রশ্ন বা উত্তরের ভেতরে ১, ২, ৩ করে লেখা তালিকার শেষ সংখ্যা */
  list: number;
};

type Levels = { subject: string; topic: string; subTopic: string };

function levelsOf(fields: Draft["fields"], path: string[] | null): Levels {
  if (path) return { subject: path[0], topic: path[1] ?? "", subTopic: path[2] ?? "" };
  const { subject = "", subcat = "", topic = "", subtopic = "" } = fields;
  // ‘সাব-ক্যাটাগরি’ লেখা থাকলে ‘টপিক’ তার ভেতরের স্তর, নইলে ‘টপিক’-ই সাব-ক্যাটাগরি
  return subcat
    ? { subject, topic: subcat, subTopic: topic || subtopic }
    : { subject, topic, subTopic: subtopic };
}

/** প্রশ্নের শেষে [ ] বন্ধনীতে লেখা পরীক্ষার নাম; ‘[০, ২]’-এর মতো গণিত নয় */
function splitSource(text: string): { text: string; source: string } {
  const m = /^([\s\S]*?)\s*\[([^\[\]]{3,300})\]\s*$/u.exec(text);
  if (!m || !/\p{L}{2}/u.test(m[2]) || !/[0-9০-৯;]/u.test(m[2])) return { text, source: "" };
  return { text: cleanText(m[1]), source: cleanText(m[2]) };
}

/**
 * Google Doc, Word বা মেসেজ থেকে কপি করা সাধারণ লেখা থেকে প্রশ্ন বাছা।
 * subjectNames: ক্যাটাগরির নামগুলো, যাতে ‘বাংলা… / ধ্বনি পরিবর্তন / অপিনিহিতি’ লাইন চেনা যায়।
 */
export function parseDocQuestions(input: string, subjectNames: Set<string>) {
  const items: ImportItem[] = [];
  const problems: Problem[] = [];
  let context: { levels: Levels; category: string; difficulty: string } = {
    levels: { subject: "", topic: "", subTopic: "" },
    category: "",
    difficulty: "",
  };
  let draft: Draft | null = null;
  /** প্রথম প্রশ্নের আগেই ক্যাটাগরির শিরোনাম থাকলে পরের শিরোনামগুলোও পরের প্রশ্নের জন্য */
  let headingsFirst = false;

  const isDone = (d: Draft) => d.answer !== null || d.options.length >= 4;
  const start = (row: number, number: number | null = null): Draft => {
    finish();
    draft = {
      row,
      number,
      text: [],
      options: [],
      answer: null,
      explanation: [],
      fields: {},
      path: null,
      mode: "text",
      list: 0,
    };
    return draft;
  };

  function finish() {
    const d = draft;
    draft = null;
    if (!d) return;
    const own = levelsOf(d.fields, d.path);
    let text = cleanText(d.text.join("\n"));

    if (!text && d.options.length === 0 && d.answer === null) {
      // শুধু ক্যাটাগরি বা পরীক্ষার নাম: পরের প্রশ্নগুলোর জন্য মনে রাখা
      context = {
        levels:
          own.subject || own.topic
            ? { ...own, subject: own.subject || context.levels.subject }
            : context.levels,
        category: d.fields.category ?? context.category,
        difficulty: d.fields.difficulty ?? context.difficulty,
      };
      return;
    }
    if (d.options.length === 0 && d.answer === null) {
      // উত্তর ছাড়া লেখা: প্রশ্নের মতো দেখালে জানানো, নইলে শিরোনাম ধরে বাদ
      if (d.number !== null || /[?？]\s*(?:\[[^\]]*\])?$/u.test(text)) {
        problems.push({ row: d.row, message: "এই প্রশ্নের অপশন বা উত্তর পাওয়া যায়নি।" });
      }
      return;
    }
    if (!text) {
      problems.push({ row: d.row, message: "এখানে উত্তর বা অপশন আছে, কিন্তু প্রশ্নের লেখা নেই।" });
      return;
    }

    let source = d.fields.source ?? "";
    if (!source) ({ text, source } = splitSource(text));
    const levels = own.subject
      ? own
      : own.topic
        ? { ...own, subject: context.levels.subject }
        : context.levels;
    const answer = d.answer ?? [];
    const raw: ImportRaw = {
      type: "written",
      text,
      options: [],
      correctIndex: null,
      answer: cleanText(answer.join("\n")),
      explanation: cleanText(d.explanation.join("\n")),
      ...levels,
      category: d.fields.category ?? context.category,
      difficulty: parseDifficulty(d.fields.difficulty ?? context.difficulty),
      year: d.fields.year ?? "",
      source,
    };

    if (d.options.length > 0) {
      if (d.options.length < 4) {
        problems.push({
          row: d.row,
          message: `চারটি অপশন দরকার, পাওয়া গেছে ${bn(d.options.length)}টি।`,
        });
        return;
      }
      const given = cleanText(answer[0]);
      if (!given) {
        problems.push({ row: d.row, message: "সঠিক উত্তর লেখা নেই। নিচে ‘উত্তর: ক’ লিখুন।" });
        return;
      }
      const index = matchAnswer(given, d.options);
      if (index < 0 || index >= d.options.length) {
        problems.push({ row: d.row, message: `উত্তর ‘${given}’ কোনো অপশনের সঙ্গে মেলেনি।` });
        return;
      }
      items.push({
        row: d.row,
        raw: {
          ...raw,
          type: "mcq",
          options: d.options,
          correctIndex: index,
          answer: "",
          explanation: cleanText([...answer.slice(1), ...d.explanation].join("\n")),
        },
      });
      return;
    }
    if (/^[(\[]?\s*[কখগঘঙa-eA-E]\s*[)\].।]?$/u.test(raw.answer)) {
      problems.push({ row: d.row, message: "উত্তর আছে, কিন্তু অপশনগুলো বোঝা যায়নি।" });
      return;
    }
    items.push({ row: d.row, raw });
  }

  /** ক্যাটাগরির লাইনটি ওপরের প্রশ্নের, নাকি নিচের প্রশ্নগুলোর শিরোনাম, তা ঠিক করে */
  function headingTarget(row: number, gap: boolean, taken: boolean): Draft {
    const d = draft;
    const idle = !d || (gap && d.options.length === 0 && d.answer === null);
    if (idle && items.length === 0 && problems.length === 0) headingsFirst = true;
    if (idle || (gap && isDone(d) && (headingsFirst || taken))) return start(row);
    return d;
  }

  /** নতুন প্রশ্নের প্রথম লাইন; একই লাইনে সব অপশন থাকলে সেগুলোও আলাদা হয় */
  function addQuestionText(d: Draft, line: string) {
    const inline = readOptions(line, 0, false);
    if (inline && inline.before && inline.options.length >= 4) {
      d.text.push(inline.before);
      d.options.push(...inline.options);
    } else if (line) d.text.push(line);
  }

  function handle(line: string, row: number, gap: boolean) {
    const d = draft;

    const label = labelOf(line);
    if (label) {
      const { field, value } = label;
      if (field === "answer" || field === "explanation") {
        const target = d ?? start(row);
        target.mode = field;
        target.list = 0;
        if (field === "answer") target.answer = [...(target.answer ?? []), value].filter(Boolean);
        else if (value) target.explanation.push(value);
        return;
      }
      const ofQuestion = field === "source" || field === "year";
      const target = ofQuestion && d ? d : headingTarget(row, gap, !!d && field in d.fields);
      target.fields[field] = value;
      return;
    }

    const parts = line.split(/\s*[/›]\s*/).map(cleanText);
    if (parts.length <= 3 && subjectNames.has(parts[0]) && parts.every(Boolean)) {
      headingTarget(row, gap, d?.path != null).path = parts;
      return;
    }

    const number = numberOf(line);
    if (number) {
      const { value, rest } = number;
      const continuesList =
        d !== null &&
        !gap &&
        value !== null &&
        !(d.mode === "text" && d.options.length > 0) &&
        (value === 1 ? d.number !== null : d.list > 0 && value === d.list + 1);
      if (!continuesList) {
        addQuestionText(start(row, value ?? 0), rest);
        return;
      }
      d.list = value;
    } else if (d && d.mode === "text" && d.options.length < 5) {
      const found = readOptions(line, d.options.length, true);
      if (found) {
        d.options.push(...found.options);
        return;
      }
    }

    if (!d || (gap && (isDone(d) || d.options.length === 0) && !number)) {
      addQuestionText(start(row), line);
      return;
    }
    if (d.mode === "explanation") d.explanation.push(line);
    else if (d.mode === "answer") (d.answer ??= []).push(line);
    else if (d.options.length === 0) addQuestionText(d, line);
    else if (d.options.length < 4) d.options[d.options.length - 1] += ` ${line}`;
    else d.explanation.push(line);
  }

  let gap = false;
  const lines = nfc(input)
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?|\v/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/\u200b/g, "")
    .split("\n");
  lines.forEach((source, i) => {
    const line = source.trim().replace(/^[*•●▪–-]\s+/, "");
    if (!line) {
      gap = true;
      return;
    }
    line.split(INLINE_LABEL).forEach((part, j) => handle(part.trim(), i + 1, gap && j === 0));
    gap = false;
  });
  finish();
  return { items, problems };
}
