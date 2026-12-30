/**
 * প্রশ্নের পূর্ণ A-to-Z অডিট: (১) প্রশ্নটি নামকৃত পরীক্ষায় আসলেই এসেছিল কিনা,
 * (২) প্রশ্ন-লেখা ও অপশনে বানান/স্পেস-ভুল, (৩) চিহ্নিত উত্তর সঠিক কিনা,
 * (৪) ব্যাখ্যা সঠিক কিনা — সব অনলাইনে নির্ভরযোগ্য সোর্স থেকে স্বতন্ত্রভাবে যাচাই।
 * সাথে AI-র নিজস্ব সোর্স-সহ ব্যাখ্যা (অ্যাডমিন পছন্দ করলে প্রশ্নে অ্যাড করা যায়)।
 * AI-কে কেবল প্রশ্নের তথ্য দেওয়া হয় — নোট নয়।
 */
import { LETTERS } from "@/lib/format";
import { askWithSearch } from "@/lib/ai-providers";

export type VerifyVerdict = "match" | "disagree" | "uncertain";
export type Authenticity = "appeared" | "not_found" | "uncertain";

export type VerifyIssue = { where: string; issue: string; original?: string; corrected?: string };

export type VerifyOutcome = {
  verdict: VerifyVerdict;
  aiAnswer: string;
  reason: string;
  sources: string[];
  explanationOk: boolean;
  authenticity: Authenticity;
  authenticityNote: string;
  issues: VerifyIssue[];
  aiExplanation: string;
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
  source: string;
};

const VERDICTS = new Set(["match", "disagree", "uncertain"]);
const AUTHENTICITY = new Set(["appeared", "not_found", "uncertain"]);
const BN_LETTERS = ["ক", "খ", "গ", "ঘ"];

export function buildVerifyPrompt(q: VerifyQuestion): string {
  const lines: string[] = [
    "তুমি একজন নিরপেক্ষ প্রশ্ন-নিরীক্ষক। নিচের প্রশ্নটির পূর্ণ যাচাই করবে — অনলাইনে নির্ভরযোগ্য সোর্স",
    "(সরকারি/পরীক্ষা-সাইট, বিশ্বকোষ, প্রতিষ্ঠিত সংবাদমাধ্যম, শিক্ষা-সাইট) থেকে স্বতন্ত্রভাবে সার্চ করে।",
    "অনুমান চলবে না; সোর্স না পেলে সৎভাবে uncertain/অজানা দেবে।",
    "",
    `বিষয়: ${q.subject}`,
    `দাবিকৃত উৎস: ${q.source || "—"} (এই পরীক্ষায় প্রশ্নটি এসেছিল বলে দাবি করা হয়)`,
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
    "যাচাই-কাজ:",
    "১. সত্যতা (authenticity): সার্চ করে দেখো প্রশ্নটি/এর মূল-তথ্য সত্যিই ওই পরীক্ষায় এসেছিল কিনা।",
    "   - প্রমাণ পেলে 'appeared'; খুঁজেও কিছু মেলেনি তবে 'uncertain' (এটাই ডিফল্ট);",
    "   - কেবল বিশ্বাসযোগ্য সোর্সে ওই পরীক্ষার প্রশ্নপত্র/সমাধান পেয়ে প্রশ্নটির কোনো অংশই তাতে না-মিললে বা",
    "     প্রশ্নটি ভিন্ন-পরীক্ষার বলে স্পষ্ট প্রমাণ পেলে 'not_found'। অনুপস্থিতি-প্রমাণ দুর্লভ — বিরলভাবেই ব্যবহার করবে।",
    "২. বানান/স্পেস/যতি (issues): প্রশ্ন-লেখা, প্রতিটি বিকল্প ও ব্যাখ্যায় ভুল বানান, বাদ-পড়া/অতিরিক্ত স্পেস, ডুপ্লিকেট শব্দ",
    "   এবং যতি চিহ্নের প্রকৃত ভুল (বাদ-পড়া দাঁড়ি । বা প্রশ্নবোধক ?, ভুল-স্থানে কমা/সেমিকোলন, যতির আশপাশের ভুল স্পেস)",
    "   খোঁজো (বিশেষত বাংলা যুক্তবর্ণ ও মাত্রা)। শুধু নিশ্চিত ভুল জানাও — শৈলীগত পছন্দ নয়:",
    "   এক-উদ্ধৃতি বনাম দুই-উদ্ধৃতি-চিহ্ন (‘…’ বনাম \"…\") বা হাইফেন বনাম ড্যাশ একা ভুল নয়; একই প্রশ্নের ভেতরে অসামঞ্জস্য হলে তবেই জানাও।",
    "   একই ভুল একবারই জানাও — প্রশ্ন ও ব্যাখ্যা দু-জায়গায় থাকলে এক-তালিকায়। পরিষ্কার হলে []।",
    "   প্রতিটি সংশোধনযোগ্য ভুলে 'where' দেবে 'প্রশ্ন' বা 'বিকল্প (ক)'…'বিকল্প (ঘ)' বা 'ব্যাখ্যা'; সাথে 'original' (ভুল-অংশের হুবহু লেখা —",
    "   যতটা সম্ভব ছোট, শুধু ভুল-শব্দ/যতি; তবে তথ্য-ভুল সংশোধনে পুরো-বাক্য লাগতে পারে) ও 'corrected' (সঠিক লেখা)।",
    "   সংশোধন-প্রস্তাব দেওয়া না-গেলে এ-দুটো খালি রাখবে।",
    "৩. উত্তর (verdict): MCQ হলে সোর্স-ভিত্তিতে নিজের সঠিক উত্তরের অক্ষর বের করো। চিহ্নিত উত্তরের সাথে মিললে match,",
    "   না-মিললে disagree; সিদ্ধান্ত অস্পষ্ট/দ্ব্যর্থক প্রশ্ন হলে uncertain।",
    "   বাতিল-চিহ্নিত প্রশ্নে কোনো বিকল্প সত্যিই সঠিক প্রমাণিত হলে disagree, নইলে match।",
    "৪. ব্যাখ্যা (explanation_ok): প্রচলিত ব্যাখ্যায় বড় তথ্য-ভুল থাকলে false।",
    "৫. নিজস্ব ব্যাখ্যা (ai_explanation): ১২০–১৬০ শব্দের পরিষ্কার বাংলা ব্যাখ্যা — কেন সঠিক উত্তরটি সঠিক,",
    "   ভুল বিকল্পগুলো কেন ভুল; কোনো শিরোনাম/মার্কডাউন/ইমোজি নয়।",
    "৬. sources: সিদ্ধান্তের ১–৩টি আসল URL।",
    "",
    "উত্তর দেবে শুধু নিচের JSON-টি — কোনো শিরোনাম, মার্কডাউন ব্যাকটিক বা অতিরিক্ত লেখা নয়:",
    '{"authenticity":"appeared|not_found|uncertain","authenticity_note":"১-২ বাক্য","issues":[{"where":"প্রশ্ন|বিকল্প (ক)|ব্যাখ্যা","issue":"...","original":"হুবহু ভুল-অংশ","corrected":"সঠিক লেখা"}],"answer_letter":"ক|খ|গ|ঘ|অজানা","verdict":"match|disagree|uncertain","explanation_ok":true,"ai_explanation":"...","reason":"২-৩ বাক্যে সোর্স-ভিত্তিক সিদ্ধান্ত","sources":["url"]}',
  );
  return lines.join("\n");
}

type ParsedAudit = {
  authenticity?: string;
  authenticity_note?: string;
  issues?: unknown;
  answer_letter?: string;
  verdict?: string;
  explanation_ok?: unknown;
  ai_explanation?: string;
  reason?: string;
  sources?: unknown;
};

/** মডেল-আউটপুট থেকে JSON বের করা (ব্যাকটিক/আশেপাশের-লেখা সহনশীল) */
function parseJson(text: string): ParsedAudit | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as ParsedAudit;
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

function normalizeIssues(raw: unknown): VerifyIssue[] {
  if (!Array.isArray(raw)) return [];
  const out: VerifyIssue[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, 12)) {
    if (item && typeof item === "object") {
      const rec = item as Record<string, unknown>;
      const where = String(rec.where ?? "").slice(0, 60);
      const issue = String(rec.issue ?? "").slice(0, 300);
      const original = String(rec.original ?? "").trim().slice(0, 300);
      const corrected = String(rec.corrected ?? "").trim().slice(0, 300);
      if (!where || !issue) continue;
      // একই সমস্যার ডুপ্লিকেট বাদ (মডেল মাঝেমধ্যে একই ভুল দু-বার জানায়)
      const key = `${where}|${issue}|${original}|${corrected}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(original && corrected ? { where, issue, original, corrected } : { where, issue });
    } else if (typeof item === "string" && item.trim()) {
      const text = item.slice(0, 300);
      const key = `—|${text}|`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ where: "—", issue: text });
    }
  }
  return out;
}

export async function verifyQuestion(q: VerifyQuestion): Promise<VerifyOutcome | null> {
  const result = await askWithSearch(buildVerifyPrompt(q));
  if (!result) return null;
  const parsed = parseJson(result.text);
  if (!parsed || !parsed.verdict || !VERDICTS.has(parsed.verdict)) {
    console.error(`verify: unparsable output for q#${q.id}: ${result.text.slice(0, 200)}`);
    return null;
  }

  const letter = normalizeLetter(String(parsed.answer_letter ?? "অজানা"));
  const aiAnswer =
    q.type === "mcq"
      ? letter !== "অজানা"
        ? `${letter}) ${q.options[BN_LETTERS.indexOf(letter)] ?? ""}`
        : "নির্দিষ্ট করা যায়নি"
      : String(parsed.ai_explanation ?? result.text).slice(0, 300);

  let verdict = parsed.verdict as VerifyVerdict;
  // MCQ-তে অক্ষর-তুলনাই চূড়ান্ত (বস্তুনিষ্ঠ); বাতিল-প্রশ্নে বিকল্প সঠিক প্রমাণিত = অমিল
  if (q.type === "mcq" && letter !== "অজানা") {
    const aiIndex = BN_LETTERS.indexOf(letter);
    if (q.correctIndex === null) verdict = "disagree";
    else if (aiIndex !== q.correctIndex) verdict = "disagree";
    else verdict = "match";
  }

  const authenticity = AUTHENTICITY.has(String(parsed.authenticity))
    ? (parsed.authenticity as Authenticity)
    : "uncertain";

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
    authenticity,
    authenticityNote: String(parsed.authenticity_note ?? "").slice(0, 500),
    issues: normalizeIssues(parsed.issues),
    aiExplanation: String(parsed.ai_explanation ?? "").trim().slice(0, 4000),
    provider: result.provider,
    model: result.model,
    searched: result.searched || allSources.length > 0,
  };
}
