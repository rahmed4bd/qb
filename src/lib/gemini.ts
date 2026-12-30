type GeminiData = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
} | null;

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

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

type GroqData = { choices?: { message?: { content?: string } }[] } | null;

/**
 * ফলব্যাক: Gemini সব-চেষ্টায় ব্যর্থ হলে Groq-এর ফ্রি-টায়ার (OpenAI-সামঞ্জস্য) চেষ্টা করা।
 * GROQ_API_KEY সেট করা থাকলেই সক্রিয়; না থাকলে আচরণ আগের মতোই।
 */
async function askGroq(prompt: string): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.6,
        max_completion_tokens: 4096,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) {
      const body = (await response.text().catch(() => "")).slice(0, 300);
      console.error(`groq fallback failed: status=${response.status} ${body}`);
      return null;
    }
    const data = (await response.json().catch(() => null)) as GroqData;
    const answer = data?.choices?.[0]?.message?.content?.trim() ?? null;
    if (!answer) console.error("groq fallback: empty choices");
    return answer;
  } catch (error) {
    console.error(`groq fallback threw: ${String(error).slice(0, 300)}`);
    return null;
  }
}

export type GeminiResult = { answer: string | null; lastStatus: number };

/**
 * প্রথমে সার্চ-গ্রাউন্ডিংসহ, পরে টুল ছাড়া চেষ্টা করা হয় — ফ্রি-কোটায় সার্চ-টুলের
 * আলাদা সীমা শেষ হলে বা টুল সমর্থিত না হলেও উত্তর আসতে পারে। ব্যর্থ চেষ্টার
 * স্ট্যাটাস ও কারণ সার্ভার-লগে রাখা হয় যাতে সমস্যা খুঁজে পাওয়া যায়।
 */
export async function askGemini(model: string, key: string, prompt: string): Promise<GeminiResult> {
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
      const answer = data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim();
      if (answer) return { answer, lastStatus: 200 };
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
  const groqAnswer = await askGroq(prompt);
  if (groqAnswer) return { answer: groqAnswer, lastStatus: 200 };
  return { answer: null, lastStatus };
}
