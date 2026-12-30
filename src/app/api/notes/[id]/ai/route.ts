import { ApiError, handle, parseId, readJson } from "@/lib/http";
import { KUBIJNANI_ENABLED } from "@/lib/feature-flags";
import { askGemini } from "@/lib/gemini";
import { extractKeywords, scoreSection, stripHtml } from "@/lib/note-context";
import { getNote } from "@/lib/notes";
import { noteStructure } from "@/lib/note-view";
import { getUser } from "@/lib/auth";
import { releaseAiSlot, reserveAiSlot } from "@/lib/ai-limit";

type Ctx = { params: Promise<{ id: string }> };

/** প্রশ্নের সঙ্গে নোটের কোন সেকশনগুলো প্রাসঙ্গিক — সেগুলোর লেখা গুছিয়ে আনা */
function pickPassages(content: string, question: string, maxSections = 4, maxChars = 10_000) {
  const keywords = extractKeywords([question], 24);
  if (!keywords.length) return [];
  const { sections } = noteStructure(content);
  const scored = sections
    .map((section) => ({
      label: section.headingHtml.replace(/<[^>]+>/g, "").trim(),
      text: stripHtml(section.body),
      score: scoreSection(stripHtml(section.body).toLowerCase(), keywords),
    }))
    .filter((section) => section.score > 0 && section.text.length > 20)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSections);
  const out: { label: string; text: string }[] = [];
  let total = 0;
  for (const section of scored) {
    const text = section.text.length > 2_600 ? `${section.text.slice(0, 2_600)}…` : section.text;
    if (total + text.length > maxChars) break;
    total += text.length;
    out.push({ label: section.label, text });
  }
  return out;
}

/**
 * নোটের AI-সহকারী — কেবল লগইন করা ব্যবহারকারীরা ব্যবহার করতে পারেন।
 * নোটের প্রাসঙ্গিক অংশ + প্রয়োজনে অনলাইন-সার্চ মিলিয়ে নিরপেক্ষ উত্তর।
 */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  if (!KUBIJNANI_ENABLED) throw new ApiError(503, "কিউবিজ্ঞানী সাময়িকভাবে বন্ধ আছে।");
  const user = await getUser();
  if (!user) throw new ApiError(401, "নোটের AI সহায়তা ব্যবহারে আগে লগইন করুন।");

  const note = await getNote(parseId((await ctx.params).id));
  if (!note || (!note.published && user.role !== "admin")) {
    throw new ApiError(404, "নোটটি খুঁজে পাওয়া যায়নি।");
  }

  const body = await readJson(req);
  const question = String(body.question ?? "").trim().slice(0, 400);
  if (!question) throw new ApiError(422, "আপনার প্রশ্ন লিখুন।", { question: "প্রশ্ন লিখুন।" });

  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ApiError(503, "AI সহায়তা এখনো চালু নেই — GEMINI_API_KEY যুক্ত করা হয়নি।");
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  // প্রতি-ইউজার দৈনিক সীমা — অ্যাডমিন অব্যতিক্রম
  await reserveAiSlot(req, user);

  const passages = pickPassages(note.content, question);
  const lines: string[] = [
    "তুমি একজন অভিজ্ঞ বাংলা মাধ্যম শিক্ষক। নিচের অধ্যায়-নোটটি পড়ে শিক্ষার্থীর প্রশ্নের স্পষ্ট ও সহজ উত্তর দেবে।",
    "",
    `নোটের শিরোনাম: ${note.title}`,
    "",
    "শিক্ষার্থীর প্রশ্ন:",
    question,
    "",
  ];
  if (passages.length) {
    lines.push("নোট থেকে খুঁজে বের করা প্রাসঙ্গিক অংশ (প্রাথমিক সূত্র):");
    for (const passage of passages) {
      lines.push(`— [${passage.label}]`, passage.text, "");
    }
  } else {
    lines.push("নোটে এই প্রশ্নের সরাসরি উত্তর পাওয়া যায়নি।", "");
  }
  lines.push(
    "নিয়ম:",
    "- প্রথমে নোটের অংশগুলো মিলিয়ে উত্তর দাও; নোটে না থাকলে নিজের জ্ঞান ও (সার্চ ফলাফল পেলে) অনলাইন-তথ্য দিয়ে সম্পূর্ণ উত্তর দাও — তখন স্পষ্ট বলো যে এটি নোটের বাইরের তথ্য।",
    "- নোটের কোনো তথ্য ভুল মনে হলে নিরপেক্ষভাবে সংশোধন করে বলো।",
    "- সরাসরি সাধারণ বাংলা লেখা দাও: কোনো শিরোনাম, বুলেট চিহ্ন, ইমোজি বা মার্কডাউন নয়।",
    "- উত্তর সর্বোচ্চ ২০০ শব্দে রাখো।",
  );

  const { answer, lastStatus } = await askGemini(model, key, lines.join("\n"));
  if (!answer) {
    await releaseAiSlot(req, user); // ব্যর্থ-চেষ্টা কোটা না খায়
    throw new ApiError(
      lastStatus === 429 ? 429 : 502,
      lastStatus === 429
        ? "AI অনুরোধের সীমা শেষ হয়েছে — একটু পরে আবার চেষ্টা করুন।"
        : "AI থেকে উত্তর আনা যায়নি। একটু পরে আবার চেষ্টা করুন।",
    );
  }
  return Response.json({ answer });
});
