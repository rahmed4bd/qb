import { ApiError, handle, parseId } from "@/lib/http";
import { DIFFICULTY_LABEL, LETTERS } from "@/lib/format";
import { extractKeywords, findNotePassages } from "@/lib/note-context";
import { getQuestion } from "@/lib/questions";

type Ctx = { params: Promise<{ id: string }> };
type Question = NonNullable<Awaited<ReturnType<typeof getQuestion>>>;
type GeminiData = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
} | null;

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/** প্রশ্নের তথ্য, নোট-অংশ ও শিক্ষার্থীর প্রশ্ন থেকে Gemini-র জন্য বাংলা নির্দেশনা */
function buildPrompt(q: Question, passages: { label: string; text: string }[], ask: string): string {
  const lines: string[] = [
    "তুমি একজন অভিজ্ঞ বাংলা মাধ্যম শিক্ষক ও প্রশ্ন-যাচাইকারী। শিক্ষার্থীর বোঝার উপযোগী সংক্ষিপ্ত ও স্পষ্ট বাংলা ব্যাখ্যা লিখবে।",
    "",
    `বিষয়: ${q.subject}`,
    `টপিক: ${[q.topic, q.subTopic].filter(Boolean).join(" / ") || "—"}`,
    `ক্যাটাগরি: ${q.category} (${DIFFICULTY_LABEL[q.difficulty]})`,
    "",
    "প্রশ্ন:",
    q.text,
    "",
  ];
  if (q.type === "mcq") {
    lines.push("বিকল্প:");
    q.options.forEach((option, i) => lines.push(`${LETTERS[i]}) ${option}`));
    const correct = q.correctIndex ?? 0;
    lines.push("", `সঠিক উত্তর (চিহ্নিত): ${LETTERS[correct]}) ${q.options[correct] ?? ""}`);
  } else {
    lines.push("উত্তর:", q.answer);
  }
  if (q.explanation) {
    lines.push("", `প্রচলিত ব্যাখ্যা (রেফারেন্স; প্রয়োজন হলে উন্নত করো): ${q.explanation}`);
  }
  if (ask.trim()) {
    lines.push("", `শিক্ষার্থীর অতিরিক্ত প্রশ্ন (এটির সরাসরি উত্তরও দাও): ${ask.trim()}`);
  }
  if (passages.length) {
    lines.push("", "অধ্যায়-নোট থেকে সার্চ করে বের করা প্রাসঙ্গিক অংশ (প্রাথমিক সূত্র হিসেবে ব্যবহার করো):");
    for (const passage of passages) {
      lines.push(`— [${passage.label}]`, passage.text, "");
    }
  }
  lines.push(
    "",
    "নিয়ম:",
    "- সঠিক উত্তর কেন সঠিক, তা ধাপে ধাপে ও সহজ ভাষায় ব্যাখ্যা করো।",
    q.type === "mcq" ? "- এক-দুই লাইনে বোঝাও ভুল বিকল্পগুলো কেন ভুল।" : "- উত্তরের মূল পয়েন্টগুলো গুছিয়ে দেখাও।",
    "- নোটের অংশগুলো প্রাথমিক সূত্র; সেগুলোর সঙ্গে মিলিয়ে যাচাই করো। নোটে না পেলে বা সন্দেহ হলে নিজের জ্ঞান ও (সার্চ ফলাফল পেলে) অনলাইন-তথ্য মিলিয়ে নিরপেক্ষ সিদ্ধান্ত দাও।",
    "- নিরপেক্ষ থাকো: চিহ্নিত উত্তর ভুল বা প্রশ্নটি দ্ব্যর্থক মনে হলে সরাসরি বলো এবং তথ্যের ভিত্তিতে কোনটি সঠিক বা সমস্যা কোথায় তা ব্যাখ্যা করো।",
    "- প্রয়োজনে ছোট উদাহরণ দিতে পারো।",
    "- সরাসরি সাধারণ বাংলা লেখা দাও: কোনো শিরোনাম, বুলেট চিহ্ন, ইমোজি বা মার্কডাউন নয়।",
    "- পুরো ব্যাখ্যা সর্বোচ্চ ১৫০ শব্দে রাখো।",
  );
  return lines.join("\n");
}

async function callGemini(model: string, key: string, prompt: string, withSearch: boolean) {
  return fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      // প্রয়োজনে মডেল নিজে অনলাইন সোর্স খুঁজে যাচাই করতে পারে
      ...(withSearch ? { tools: [{ google_search: {} }] } : {}),
      generationConfig: {
        temperature: 0.6,
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingLevel: "low" },
      },
    }),
    signal: AbortSignal.timeout(60_000),
  });
}

/**
 * প্রথমে সার্চ-গ্রাউন্ডিংসহ, পরে টুল ছাড়া চেষ্টা করা হয় — ফ্রি-কোটায় সার্চ-টুলের
 * আলাদা সীমা শেষ হলে বা টুল সমর্থিত না হলেও উত্তর আসতে পারে। ব্যর্থ চেষ্টার
 * স্ট্যাটাস ও কারণ সার্ভার-লগে রাখা হয় যাতে সমস্যা খুঁজে পাওয়া যায়।
 */
async function askGemini(model: string, key: string, prompt: string) {
  const withSearchPlan = [true, false, false];
  let lastStatus = 0;
  let lastBody = "";
  for (let i = 0; i < withSearchPlan.length; i++) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1200));
    let response: Response;
    try {
      response = await callGemini(model, key, prompt, withSearchPlan[i]);
    } catch (error) {
      lastStatus = 0;
      lastBody = String(error).slice(0, 300);
      console.error(`gemini attempt ${i + 1} (search=${withSearchPlan[i]}) threw: ${lastBody}`);
      continue;
    }
    if (response.ok) {
      const data = (await response.json().catch(() => null)) as GeminiData;
      const explanation = data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim();
      if (explanation) return { explanation, lastStatus: 200 };
      lastStatus = response.status;
      lastBody = "ok but empty candidates (finishReason?)";
      console.error(`gemini attempt ${i + 1} (search=${withSearchPlan[i]}): ${lastBody}`);
      continue;
    }
    lastStatus = response.status;
    lastBody = (await response.text().catch(() => "")).slice(0, 300);
    console.error(
      `gemini attempt ${i + 1} (search=${withSearchPlan[i]}) failed: status=${lastStatus} ${lastBody}`,
    );
  }
  console.error(`gemini all attempts failed: last status=${lastStatus} ${lastBody}`);
  return { explanation: null, lastStatus };
}

/** সবার জন্য উন্মুক্ত: প্রশ্নটির জন্য AI-র নিরপেক্ষ মতামত; চাইলে নিজের প্রশ্নও করা যায় */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const question = await getQuestion(parseId((await ctx.params).id));
  if (!question) throw new ApiError(404, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");

  const body = (await req.json().catch(() => ({}))) as { question?: string };
  const ask = typeof body.question === "string" ? body.question.slice(0, 400) : "";

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new ApiError(503, "AI ব্যাখ্যা এখনো চালু নেই — GEMINI_API_KEY যুক্ত করা হয়নি।");
  }
  // হালকা ও দ্রুত মডেল — সংক্ষিপ্ত বাংলা ব্যাখ্যার জন্য যথেষ্ট; বড় মডেলগুলো প্রায়ই ব্যস্ত থাকে
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  // প্রশ্ন + বিকল্প + শিক্ষার্থীর প্রশ্ন থেকে নোট-সার্চের কীওয়ার্ড
  const keywords = extractKeywords([
    question.text,
    ...(question.type === "mcq" ? question.options : [question.answer]),
    ask,
  ]);
  const passages = await findNotePassages(keywords);
  const prompt = buildPrompt(question, passages, ask);

  const { explanation, lastStatus } = await askGemini(model, key, prompt);
  if (!explanation) {
    throw new ApiError(
      lastStatus === 429 ? 429 : 502,
      lastStatus === 429
        ? "AI অনুরোধের সীমা শেষ হয়েছে — একটু পরে আবার চেষ্টা করুন।"
        : "AI থেকে ব্যাখ্যা আনা যায়নি। একটু পরে আবার চেষ্টা করুন।",
    );
  }
  return Response.json({ explanation });
});
