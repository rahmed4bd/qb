/**
 * বহু-প্রোভাইডার AI-চেইন (সার্চ-গ্রাউন্ডেড যাচাইয়ের জন্য)।
 * ক্রম: Gemini (Google Search গ্রাউন্ডিং) → OpenRouter (:online) → Wireseal → Groq।
 * প্রতিটি প্রোভাইডার env-কি সেট না থাকলে নীরবে স্কিপ হয়; সব-ব্যর্থ হলে null।
 * Wireseal = BYOK-গেটওয়ে (api.wireseal.dev/v1); কি = wsl_live_…; wireseal/never-stop মডেল-অ্যালিয়াস।
 * নোট-প্রসঙ্গ এখানে কখনো যোগ হয় না — কলার যা পাঠায় তাই-ই শুধু যায়।
 */

type WebSource = { uri: string; title?: string };

export type ProviderResult = {
  text: string;
  sources: WebSource[];
  provider: "gemini" | "openrouter" | "wireseal" | "groq";
  model: string;
  /** প্রোভাইডার নিজে অনলাইন-সার্চ করেছে কিনা (সোর্স পেলে true) */
  searched: boolean;
};

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

type GeminiData = {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
};

async function askGeminiSearch(prompt: string): Promise<ProviderResult | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  // সার্চ-কোটা/টুল-অসমর্থনে ব্যর্থ হলে একবার সার্চ-ছাড়া চেষ্টা (যেমন ai-explain-এর সিঁড়ি)
  for (const withSearch of [true, false]) {
    const response = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        ...(withSearch ? { tools: [{ google_search: {} }] } : {}),
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
      signal: AbortSignal.timeout(75_000),
    });
    if (!response.ok) {
      console.error(
        `gemini-search(${withSearch}) failed: status=${response.status} ${(await response.text().catch(() => "")).slice(0, 200)}`,
      );
      if (withSearch) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      return null;
    }
    const data = (await response.json().catch(() => null)) as GeminiData | null;
    const candidate = data?.candidates?.[0];
    const text = candidate?.content?.parts?.map((p) => p.text ?? "").join("").trim() ?? "";
    if (!text) {
      console.error(`gemini-search(${withSearch}): empty candidates`);
      continue;
    }
    const sources: WebSource[] = (candidate?.groundingMetadata?.groundingChunks ?? [])
      .map((chunk) => ({ uri: chunk.web?.uri ?? "", title: chunk.web?.title }))
      .filter((s) => s.uri)
      .slice(0, 6);
    return { text, sources, provider: "gemini", model, searched: sources.length > 0 };
  }
  return null;
}

type OpenAiShape = {
  choices?: {
    message?: {
      content?: string | null;
      annotations?: { url_citation?: { url?: string; title?: string } }[];
    };
  }[];
};

/** OpenAI-সামঞ্জস্য চ্যাট-এন্ডপয়েন্ট (OpenRouter ও Wireseal দুটোতেই) */
async function askOpenAiCompatible(
  provider: "openrouter" | "wireseal" | "groq",
  endpoint: string,
  key: string,
  model: string,
  prompt: string,
): Promise<ProviderResult | null> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      max_tokens: 2048,
    }),
    signal: AbortSignal.timeout(75_000),
  });
  if (!response.ok) {
    console.error(
      `${provider} failed: status=${response.status} ${(await response.text().catch(() => "")).slice(0, 200)}`,
    );
    return null;
  }
  const data = (await response.json().catch(() => null)) as OpenAiShape | null;
  const message = data?.choices?.[0]?.message;
  const text = (message?.content ?? "").trim();
  if (!text) return null;
  const sources: WebSource[] = (message?.annotations ?? [])
    .map((a) => ({ uri: a.url_citation?.url ?? "", title: a.url_citation?.title }))
    .filter((s) => s.uri)
    .slice(0, 6);
  return { text, sources, provider, model, searched: sources.length > 0 };
}

async function askOpenRouter(prompt: string): Promise<ProviderResult | null> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return null;
  // :online সাফিক্স = OpenRouter-এর ওয়েব-প্লাগিন; মডেল env দিয়ে বদলানো যায়
  const model = process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash:online";
  return askOpenAiCompatible("openrouter", "https://openrouter.ai/api/v1/chat/completions", key, model, prompt);
}

async function askWireseal(prompt: string): Promise<ProviderResult | null> {
  const key = process.env.WIRESEAL_API_KEY;
  if (!key) return null;
  // wireseal/never-stop = 429/402-এ রুট-ফেইলওভার-পুল (নিচের আসল-মডেল উত্তরের model-ফিল্ডে আসে)
  const model = process.env.WIRESEAL_MODEL || "wireseal/never-stop";
  return askOpenAiCompatible("wireseal", "https://api.wireseal.dev/v1/chat/completions", key, model, prompt);
}

async function askGroqSearch(prompt: string): Promise<ProviderResult | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const result = await askOpenAiCompatible("groq", "https://api.groq.com/openai/v1/chat/completions", key, model, prompt);
  return result ? { ...result, searched: false } : null; // Groq-এ নেটিভ সার্চ নেই
}

/** চেইন চালিয়ে প্রথম-সফল উত্তর; সব-ব্যর্থে null */
export async function askWithSearch(prompt: string): Promise<ProviderResult | null> {
  const chain = [askGeminiSearch, askOpenRouter, askWireseal, askGroqSearch];
  for (const provider of chain) {
    try {
      const result = await provider(prompt);
      if (result) return result;
    } catch (error) {
      console.error(`provider chain error (${provider.name}): ${String(error).slice(0, 200)}`);
    }
  }
  return null;
}
