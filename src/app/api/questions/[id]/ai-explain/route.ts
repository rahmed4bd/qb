import { requireAdmin } from "@/lib/auth";
import { ApiError, handle, parseId } from "@/lib/http";
import { DIFFICULTY_LABEL, LETTERS } from "@/lib/format";
import { getQuestion } from "@/lib/questions";

type Ctx = { params: Promise<{ id: string }> };
type Question = NonNullable<Awaited<ReturnType<typeof getQuestion>>>;

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/** প্রশ্নের তথ্য থেকে Gemini-র জন্য বাংলা নির্দেশনা */
function buildPrompt(q: Question): string {
  const lines: string[] = [
    "তুমি একজন অভিজ্ঞ বাংলা মাধ্যম শিক্ষক। শিক্ষার্থীর বোঝার উপযোগী সংক্ষিপ্ত ও স্পষ্ট বাংলা ব্যাখ্যা লিখবে।",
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
    lines.push("", `সঠিক উত্তর: ${LETTERS[correct]}) ${q.options[correct] ?? ""}`);
  } else {
    lines.push("উত্তর:", q.answer);
  }
  if (q.explanation) {
    lines.push("", `প্রচলিত ব্যাখ্যা (রেফারেন্স; প্রয়োজন হলে উন্নত করো): ${q.explanation}`);
  }
  lines.push(
    "",
    "নিয়ম:",
    "- সঠিক উত্তর কেন সঠিক, তা ধাপে ধাপে ও সহজ ভাষায় ব্যাখ্যা করো।",
    q.type === "mcq" ? "- এক-দুই লাইনে বোঝাও ভুল বিকল্পগুলো কেন ভুল।" : "- উত্তরের মূল পয়েন্টগুলো গুছিয়ে দেখাও।",
    "- প্রয়োজনে ছোট উদাহরণ দিতে পারো।",
    "- সরাসরি সাধারণ বাংলা লেখা দাও: কোনো শিরোনাম, বুলেট চিহ্ন বা মার্কডাউন নয়।",
    "- পুরো ব্যাখ্যা সর্বোচ্চ ১২০ শব্দে রাখো।",
  );
  return lines.join("\n");
}

/** অ্যাডমিন: প্রশ্নটির জন্য Gemini দিয়ে ব্যাখ্যা তৈরি */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const question = await getQuestion(parseId((await ctx.params).id));
  if (!question) throw new ApiError(404, "প্রশ্নটি খুঁজে পাওয়া যায়নি।");

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new ApiError(503, "AI ব্যাখ্যা এখনো চালু নেই — GEMINI_API_KEY যুক্ত করা হয়নি।");
  }
  // হালকা ও দ্রুত মডেল — সংক্ষিপ্ত বাংলা ব্যাখ্যার জন্য যথেষ্ট; বড় মডেলগুলো প্রায়ই ব্যস্ত থাকে
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  let response: Response;
  try {
    response = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt(question) }] }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 2048,
          thinkingConfig: { thinkingLevel: "low" },
        },
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new ApiError(502, "AI সার্ভিসে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।");
  }

  if (response.status === 429) {
    throw new ApiError(429, "AI অনুরোধের সীমা শেষ হয়েছে — একটু পরে আবার চেষ্টা করুন।");
  }
  if (!response.ok) {
    throw new ApiError(502, "AI থেকে ব্যাখ্যা আনা যায়নি। একটু পরে আবার চেষ্টা করুন।");
  }

  const data = (await response.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  } | null;
  const explanation = data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!explanation) throw new ApiError(502, "AI খালি উত্তর দিয়েছে। আবার চেষ্টা করুন।");

  return Response.json({ explanation });
});
