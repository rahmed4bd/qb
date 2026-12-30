/**
 * প্রশ্ন-সত্যায়ন: চিহ্নিত উত্তর ও ব্যাখ্যা অনলাইনে নির্ভরযোগ্য সোর্স থেকে
 * স্বতন্ত্রভাবে যাচাই। AI-কে কেবল প্রশ্নের তথ্য দেওয়া হয় — নোট নয়।
 */
import { LETTERS } from "@/lib/format";
import { askWithSearch } from "@/lib/ai-providers";

export type VerifyVerdict = "match" | "disagree" | "uncertain";

export type VerifyOutcome = {
  verdict: VerifyVerdict;
  aiAnswer: string;
  reason: string;
  sources: string[];
  explanationOk: boolean;
  provider: string;
  model: string;
  searched: boolean;
};

export type VerifyQuestion = {
  id: number;
  type: string;
  text: string;
  options: string[];
  correctIndex: number | null;
  answer: string;
  explanation: string;
  subject: string;
};

const VERDICTS = new Set(["match", "disagree", "uncertain"]);
const BN_LETTERS = ["ক", "খ", "গ", "ঘ"];

export function buildVerifyPrompt(q: VerifyQuestion): string {
  const lines: string[] = [
    "তুমি একজন নিরপেক্ষ প্রশ্ন-যাচাইকারী। নিচের প্রশ্নটির চিহ্নিত উত্তর ও ব্যাখ্যা অনলাইনে নির্ভরযোগ্য সোর্স",
    "(সরকারি সাইট, বিশ্বকোষ, প্রতিষ্ঠিত সংবাদমাধ্যম ও শিক্ষা-সাইট) থেকে স্বতন্ত্রভাবে সার্চ করে যাচাই করবে।",
    "অনুমান চলবে না — সোর্স না পেলে সৎভাবে uncertain দেবে।",
    "",
    `বিষয়: ${q.subject}`,
    "প্রশ্ন:",
    q.text,
    "",
  ];
  if (q.type === "mcq") {
    lines.push("বিকল্প:");
    q.options.forEach((option, i) => lines.push(`${LETTERS[i]}) ${option}`));
    if (q.correctIndex === null) {
      lines.push("", "চিহ্নিত উত্তর: নেই (প্রশ্নটি বাতিল বলে চিহ্নিত)।");
    } else {
      lines.push("", `চিহ্নিত সঠিক উত্তর: ${LETTERS[q.correctIndex]}) ${q.options[q.correctIndex] ?? ""}`);
    }
  } else {
    lines.push("প্রচলিত উত্তর:", q.answer);
  }
  if (q.explanation) {
    lines.push("", `প্রচলিত ব্যাখ্যা: ${q.explanation.slice(0, 1200)}`);
  }
  lines.push(
    "",
    "নিয়ম:",
    "- MCQ হলে সোর্স-ভিত্তিতে নিজের সঠিক উত্তরের অক্ষর বের করবে (সবচেয়ে উপযুক্ত বিকল্প)।",
    "- চিহ্নিত উত্তর ভুল হলে disagree; সোর্স-সিদ্ধান্ত অস্পষ্ট/দ্ব্যর্থক প্রশ্ন হলে uncertain; মিললে match।",
    "- বাতিল-চিহ্নিত প্রশ্নে সত্যিই কোনো বিকল্প সঠিক না হলে match; কোনো বিকল্প সঠিক প্রমাণিত হলে disagree।",
    "- ব্যাখ্যায় বড় তথ্য-ভুল থাকলে explanation_ok=false।",
    "- sources-এ ১–৩টি আসল URL দেবে (যেগুলো থেকে সিদ্ধান্ত নিয়েছে)।",
    "",
    "উত্তর দেবে শুধু নিচের JSON-টি — কোনো শিরোনাম, মার্কডাউন ব্যাকটিক বা অতিরিক্ত লেখা নয়:",
    '{"verdict":"match|disagree|uncertain","answer_letter":"ক|খ|গ|ঘ|অজানা","reason":"২-৩ বাক্যে সোর্স-ভিত্তিক সিদ্ধান্ত","sources":["url"],"explanation_ok":true}',
  );
  return lines.join("\n");
}

type ParsedVerify = {
  verdict?: string;
  answer_letter?: string;
  reason?: string;
  sources?: unknown;
  explanation_ok?: unknown;
};

/** মডেল-আউটপুট থেকে JSON বের করা (ব্যাকটিক/আশেপাশের-লেখা সহনশীল) */
function parseJson(text: string): ParsedVerify | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as ParsedVerify;
  } catch {
    return null;
  }
}

function normalizeLetter(raw: string): string {
  const value = raw.trim();
  if (/^[abcd]$/i.test(value)) return BN_LETTERS["abcd".indexOf(value.toLowerCase())];
  if (BN_LETTERS.includes(value)) return value;
  return "অজানা";
}

export async function verifyQuestion(q: VerifyQuestion): Promise<VerifyOutcome | null> {
  const result = await askWithSearch(buildVerifyPrompt(q));
  if (!result) return null;
  const parsed = parseJson(result.text);
  if (!parsed || !parsed.verdict || !VERDICTS.has(parsed.verdict)) {
    console.error(`verify: unparsable output for q#${q.id}: ${result.text.slice(0, 200)}`);
    return null;
  }

  let verdict = parsed.verdict as VerifyVerdict;
  const letter = normalizeLetter(String(parsed.answer_letter ?? "অজানা"));
  const aiAnswer =
    letter !== "অজানা" && q.type === "mcq"
      ? `${letter}) ${q.options[BN_LETTERS.indexOf(letter)] ?? ""}`
      : letter === "অজানা" && q.type === "mcq"
        ? "নির্দিষ্ট করা যায়নি"
        : result.text.slice(0, 300);

  // MCQ-তে অক্ষর-তুলনাই চূড়ান্ত (বস্তুনিষ্ঠ); বাতিল-প্রশ্নে বিকল্প সঠিক প্রমাণিত = অমিল
  if (q.type === "mcq" && letter !== "অজানা") {
    const aiIndex = BN_LETTERS.indexOf(letter);
    if (q.correctIndex === null) verdict = "disagree";
    else if (aiIndex !== q.correctIndex) verdict = "disagree";
    else verdict = "match";
  }

  const rawSources = Array.isArray(parsed.sources) ? parsed.sources : [];
  const sources = rawSources
    .map((s) => (typeof s === "string" ? s : ""))
    .filter((s) => /^https?:\/\//i.test(s))
    .slice(0, 3);
  const modelSources = result.sources.map((s) => s.uri);
  const allSources = [...new Set([...sources, ...modelSources])].slice(0, 4);

  return {
    verdict,
    aiAnswer,
    reason: String(parsed.reason ?? "").slice(0, 900),
    sources: allSources,
    explanationOk: parsed.explanation_ok !== false,
    provider: result.provider,
    model: result.model,
    searched: result.searched || allSources.length > 0,
  };
}
