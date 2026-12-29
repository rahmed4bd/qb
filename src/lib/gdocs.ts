import type { DocKind } from "@/db/schema";
import { cleanText } from "@/lib/format";
import { ApiError } from "@/lib/http";

const MAX_CHARS = 8_000_000;
const MAX_MS = 20_000;

const idOf = (url: URL, pattern: RegExp) => pattern.exec(url.pathname)?.[1] ?? "";

/**
 * “যাদের লিংক আছে তারা দেখতে পারবে” করা Google Sheet/Doc থেকে সরাসরি পড়া যায়,
 * কোনো API key বা টাকা লাগে না। অন্য কোনো ঠিকানা থেকে পড়া হয় না।
 */
export function googleExportUrl(raw: string): { kind: DocKind; url: string } {
  let url: URL;
  try {
    url = new URL(cleanText(raw));
  } catch {
    throw new ApiError(422, "ঠিকানাটি বোঝা যায়নি।", { url: "ঠিকানাটি বোঝা যায়নি।" });
  }
  if (url.protocol !== "https:" || !/^(docs|drive)\.google\.com$/.test(url.hostname)) {
    throw new ApiError(422, "শুধু Google Sheet বা Google Doc-এর লিংক দেওয়া যাবে।", {
      url: "শুধু Google Sheet বা Google Doc-এর লিংক দেওয়া যাবে।",
    });
  }

  const sheet = idOf(url, /\/spreadsheets\/d\/(?:e\/)?([a-zA-Z0-9_-]{20,})/);
  if (sheet) {
    const gid = url.searchParams.get("gid") ?? /[#&?]gid=(\d+)/.exec(url.hash)?.[1] ?? "";
    return {
      kind: "sheet",
      url: `https://docs.google.com/spreadsheets/d/${sheet}/export?format=csv${gid ? `&gid=${gid}` : ""}`,
    };
  }
  const doc = idOf(url, /\/document(?:s)?\/d\/([a-zA-Z0-9_-]{20,})/);
  if (doc) {
    return { kind: "doc", url: `https://docs.google.com/document/d/${doc}/export?format=txt` };
  }
  const file = idOf(url, /\/file\/d\/([a-zA-Z0-9_-]{10,})/) || (url.searchParams.get("id") ?? "");
  if (file) {
    return { kind: "drive", url: `https://drive.google.com/uc?export=download&id=${file}` };
  }
  throw new ApiError(
    422,
    "এই লিংক থেকে ফাইলটি চেনা যায়নি। Sheet বা Doc খুলে Share → Anyone with the link চালু করে লিংকটি দিন।",
    { url: "লিংকটি চেনা যায়নি। Share → Anyone with the link চালু করে লিংকটি দিন।" },
  );
}

export async function fetchGoogleDoc(exportUrl: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(exportUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(MAX_MS),
      headers: { accept: "text/csv,text/plain,text/html,*/*" },
    });
  } catch {
    throw new ApiError(502, "Google-এর সঙ্গে সংযোগ হয়নি। আবার চেষ্টা করুন।");
  }
  // Google ফাইল পাঠাতে নিজের ডোমেইন ছাড়াও googleusercontent.com-এ ঘুরিয়ে দেয়
  const host = new URL(res.url).hostname;
  if (!/(?:^|\.)google(?:usercontent)?\.com$/.test(host)) {
    throw new ApiError(502, "লিংকটি অন্য কোথাও নিয়ে যাচ্ছে, তাই পড়া হয়নি।");
  }
  if (res.status === 401 || res.status === 403 || res.status === 404) {
    throw new ApiError(
      403,
      "ফাইলটি পড়া যায়নি। Google-এ Share খুলে ‘Anyone with the link — Viewer’ চালু করুন, তারপর আবার চেষ্টা করুন।",
    );
  }
  if (!res.ok) throw new ApiError(502, `Google ফাইলটি দিতে পারেনি (কোড ${res.status})।`);
  const text = await res.text();
  // .docx ও .xlsx আসলে zip ফাইল, লেখা হিসেবে পড়া যায় না
  if (text.startsWith("PK") || text.includes("\u0000")) {
    throw new ApiError(
      422,
      "এটি Word বা Excel ফাইল। Google Drive-এ ফাইলটি খুলে File → Save as Google Docs (বা Sheets) করুন, তারপর নতুন লিংকটি দিন।",
    );
  }
  if (text.length > MAX_CHARS) throw new ApiError(413, "ফাইলটি অনেক বড়। ভেঙে দিন।");
  if (!cleanText(text)) throw new ApiError(422, "ফাইলটি খালি মনে হচ্ছে।");
  return text;
}
