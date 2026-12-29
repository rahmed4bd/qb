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
  return { answer: null, lastStatus };
}
