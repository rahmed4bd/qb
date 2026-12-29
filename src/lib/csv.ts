import { LETTERS, cleanText } from "@/lib/format";

export const CSV_HEADERS = [
  "ধরন",
  "পরীক্ষা",
  "ক্যাটাগরি",
  "সাব-ক্যাটাগরি",
  "টপিক",
  "প্রশ্ন",
  "ক",
  "খ",
  "গ",
  "ঘ",
  "ঙ",
  "সঠিক উত্তর",
  "ব্যাখ্যা",
  "কঠিনতা",
  "সাল",
  "যেসব পরীক্ষায় এসেছে",
].map((h) => h.normalize("NFC"));

const delimiterOf = (line: string) => (line.includes("\t") ? "\t" : ",");

/** কমা (CSV) এবং ট্যাব (Excel/Google Sheets থেকে কপি-পেস্ট), দুটোই পড়তে পারে। */
export function parseTable(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const delimiter = delimiterOf(text.split("\n", 1)[0]);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  // toCsv()-এর বসানো সুরক্ষা-চিহ্ন (') সরানো
  return rows.map((r) => r.map((c) => cleanText(c.replace(/^'(?=[=+\-@])/, ""))));
}

/** প্রথম লাইনে ‘প্রশ্ন’ নামে কলাম থাকলে এটি টেবিল, নইলে সাধারণ লেখা */
export function looksLikeTable(input: string): boolean {
  const line = input.replace(/^\uFEFF/, "").split("\n", 1)[0];
  const cells = line.split(delimiterOf(line)).map((c) => cleanText(c.replace(/^"|"\s*$/g, "")));
  return cells.length > 1 && cells.some((c) => c === "প্রশ্ন" || c.toLowerCase() === "question");
}

export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (value: string | number | null) => {
    let s = String(value ?? "");
    // Stop spreadsheets from executing user-submitted text as a formula.
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\n\r\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

const letterIndex = (letter: string) => {
  const i = LETTERS.indexOf(letter);
  return i >= 0 ? i : "abcde".indexOf(letter.toLowerCase());
};

/** ‘ক’, ‘(ক)’, ‘ক) সইত্য’, ‘b.’ কিংবা অপশনের পুরো লেখা, যেভাবেই উত্তর দেওয়া হোক */
export function matchAnswer(answer: string, options: string[]): number {
  const value = cleanText(answer).replace(/\s+/g, " ");
  const single = /^[(\[]?\s*([কখগঘঙa-eA-E])\s*[)\].।:]?$/.exec(value);
  if (single) return letterIndex(single[1]);
  const bare = value.replace(/\s*[।.]$/, "");
  const exact = options.findIndex((o) => {
    const option = o.replace(/\s+/g, " ");
    return option !== "" && (option === value || option.replace(/\s*[।.]$/, "") === bare);
  });
  if (exact >= 0) return exact;
  const lead = /^(?:[(\[]\s*([কখগঘঙa-eA-E])\s*[)\]]|([কখগঘঙa-eA-E])\s*[).।:,–-])/.exec(value);
  return lead ? letterIndex(lead[1] ?? lead[2]) : -1;
}

export function parseDifficulty(value: string): string {
  const v = cleanText(value).toLowerCase();
  if (v === "সহজ" || v === "easy") return "easy";
  if (v === "কঠিন" || v === "hard") return "hard";
  return "medium";
}
