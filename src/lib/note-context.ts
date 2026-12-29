import { eq } from "drizzle-orm";
import { db } from "@/db";
import { chapterNotes } from "@/db/schema";

/**
 * AI-র জন্য অধ্যায়-নোট সার্চ: প্রশ্ন ও বিকল্প থেকে শব্দ বের করে সব প্রকাশিত নোটের
 * শিরোনাম-ভিত্তিক সেকশনে খোঁজা, আর সবচেয়ে প্রাসঙ্গিক অংশগুলো ফেরত দেওয়া।
 */

/** সাধারণ কথ্য-শব্দ; সার্চ-কীওয়ার্ডে কাজে লাগে না */
const STOPWORDS = new Set([
  // বাংলা
  "এবং", "ও", "এর", "এই", "ওই", "তা", "তার", "তাদের", "এটা", "এটি", "যা", "যে", "যেমন", "তেমন",
  "কি", "কী", "কোন", "কোনটি", "কোনটিতে", "কোনটিকে", "নিচের", "উপরের", "নিচে", "কত", "কতটি",
  "কয়টি", "কয়েকটি", "তাই", "হয়", "হলো", "হয়েছে", "হয়ে", "হতে", "আছে", "ছিল", "থেকে", "সঙ্গে",
  "সাথে", "জন্য", "করা", "করে", "করি", "করুন", "না", "নয়", "নেই", "দিয়ে", "পরে", "আগে", "মতো",
  "রয়েছে", "বলে", "কারণ", "সব", "গুলো", "গুলি", "টি", "টা", "তাঁর", "আমার", "আপনার", "উত্তর",
  "সঠিক", "ভুল", "ব্যাখ্যা", "প্রশ্ন", "লেখা", "পড়া", "বিকল্প", "অপশন", "নিচে", "শব্দে",
  "বাক্যে", "সম্পর্কে", "মধ্যে", "ভিতরে", "ভেতরে", "কখন", "কেন", "কোথায়", "যখন", "যেখানে",
  "হলে", "করলে", "দেওয়া", "নেওয়া", "আরো", "আরও", "একটি", "একটা", "দুটি", "দুটো", "শুধু",
  "সম্পূর্ণ", "প্রকৃত", "মূল", "উদাহরণ",
  // English
  "the", "and", "for", "that", "this", "with", "from", "which", "what", "are", "was", "were",
  "has", "have", "had", "not", "does", "did", "its", "his", "her", "their", "been", "being",
  "would", "could", "should", "into", "onto", "about", "after", "before", "between", "each",
  "also", "than", "then", "them", "they", "there", "here", "when", "where", "who", "whom",
  "whose", "why", "how", "all", "any", "some", "such", "only", "very", "can", "will", "may",
  "might", "must", "shall", "per", "via", "one", "two", "following", "choose", "correct",
]);

/** HTML ট্যাগ সরিয়ে খাঁটি লেখা */
export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** প্রশ্ন/বিকল্প/উত্তর থেকে সার্চ-কীওয়ার্ড (লম্বা ও বিরল শব্দকে অগ্রাধিকার) */
export function extractKeywords(texts: (string | undefined)[], max = 48): string[] {
  const counts = new Map<string, number>();
  for (const raw of texts) {
    if (!raw) continue;
    const tokens = raw.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    for (const token0 of tokens) {
      const token = token0.normalize("NFC");
      if (token.length < 3) continue;
      if (STOPWORDS.has(token)) continue;
      if (/^\d+$/.test(token)) continue;
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  return [...counts.keys()]
    .sort((a, b) => b.length - a.length || (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
    .slice(0, max);
}

/** নোটের HTML-কে h2/h3/h4 শিরোনাম ধরে সেকশনে ভাগ করা */
function noteSections(content: string): { path: string[]; text: string }[] {
  const re = /<h([234])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/g;
  const sections: { path: string[]; text: string }[] = [];
  let path: string[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(content))) {
    const body = content.slice(last, match.index);
    if (body.trim()) sections.push({ path: [...path], text: body });
    const level = Number(match[1]);
    path = [...path.slice(0, level - 2), stripHtml(match[2])];
    last = match.index + match[0].length;
  }
  const rest = content.slice(last);
  if (rest.trim()) sections.push({ path: [...path], text: rest });
  return sections;
}

/** সেকশনে কীওয়ার্ড কতবার মিলেছে তার স্কোর */
export function scoreSection(hay: string, keywords: string[]): number {
  let score = 0;
  for (const keyword of keywords) {
    let at = hay.indexOf(keyword);
    for (let hits = 0; at >= 0 && hits < 3; hits++) {
      score += 1;
      at = hay.indexOf(keyword, at + keyword.length);
    }
  }
  return score;
}

export type NotePassage = { label: string; text: string };

/**
 * সব প্রকাশিত নোটের সেকশনগুলো কীওয়ার্ডে মিলিয়ে সবচেয়ে প্রাসঙ্গিক অংশ ফেরত;
 * কিছু না মিললে নোটের সূচিপত্র দেওয়া হয়, যাতে AI জানে নোটে কী কী আছে।
 */
export async function findNotePassages(
  keywords: string[],
  maxSections = 6,
  maxChars = 12_000,
): Promise<NotePassage[]> {
  if (!keywords.length) return [];
  const notes = await db
    .select({
      id: chapterNotes.id,
      title: chapterNotes.title,
      content: chapterNotes.content,
    })
    .from(chapterNotes)
    .where(eq(chapterNotes.published, true));
  if (!notes.length) return [];

  const scored: { passage: NotePassage; score: number }[] = [];
  for (const note of notes) {
    const headings: string[] = [];
    for (const section of noteSections(note.content)) {
      const text = stripHtml(section.text);
      headings.push(section.path[section.path.length - 1] ?? "");
      if (text.length < 40) continue;
      const score = scoreSection(text.toLowerCase(), keywords);
      if (score > 0) {
        scored.push({
          passage: {
            label: `${note.title}${section.path.length ? " — " + section.path.join(" > ") : ""}`,
            text,
          },
          score,
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const out: NotePassage[] = [];
  let total = 0;
  for (const { passage } of scored.slice(0, maxSections)) {
    const text = passage.text.length > 3_000 ? `${passage.text.slice(0, 3_000)}…` : passage.text;
    if (total + text.length > maxChars) break;
    total += text.length;
    out.push(passage);
  }

  if (!out.length) {
    // ফলব্যাক: নোটের সূচিপত্র, যাতে AI জানে নোটের ভেতরে কোথায় কী আছে
    for (const note of notes) {
      const headings = noteSections(note.content)
        .map((section) => section.path[section.path.length - 1])
        .filter(Boolean)
        .slice(0, 80);
      const text = headings.join("; ") || stripHtml(note.content).slice(0, 2_000);
      out.push({ label: `${note.title} — সূচিপত্র`, text });
    }
  }
  return out;
}
