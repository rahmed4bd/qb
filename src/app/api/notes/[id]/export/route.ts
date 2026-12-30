import { getNote } from "@/lib/notes";

type Ctx = { params: Promise<{ id: string }> };

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;",
  );

/**
 * NotebookLM (Gemini Notebook)-এর Website-সোর্স হিসেবে নেওয়ার জন্য পরিচ্ছন্ন পাতা:
 * প্রকাশিত নোটের পুরো HTML এক পাতায় — অ্যাপের নেভিগেশন বা অন্য কিছু ছাড়া।
 * নোট-পাতার ‘NotebookLM’ বাটন এই লিংকটি কপি করে দেয়; NotebookLM-এ
 * Add source → Website দিয়ে পেস্ট করলেই পুরো নোট সোর্স হয়ে যায়।
 */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!/^\d{1,9}$/.test(id)) return new Response("Not found", { status: 404 });
  const note = await getNote(Number(id));
  if (!note || !note.published) return new Response("Not found", { status: 404 });

  const title = esc(note.title);
  const html = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  body { font-family: "Noto Sans Bengali", "Hind Siliguri", system-ui, sans-serif; line-height: 1.9; max-width: 46rem; margin: 3rem auto; padding: 0 1.25rem; color: #1f2328; }
  h1 { font-size: 1.9rem; border-bottom: 2px solid #ddd; padding-bottom: .4rem; }
  h2 { font-size: 1.45rem; margin-top: 2.2rem; border-bottom: 1px solid #e5e5e5; padding-bottom: .25rem; }
  h3 { font-size: 1.2rem; margin-top: 1.6rem; }
  table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
  td, th { border: 1px solid #ccc; padding: .45rem .6rem; }
  blockquote { border-left: 3px solid #bbb; margin: 1rem 0; padding: .2rem 1rem; color: #555; }
  code { background: #f4f4f4; padding: .1rem .3rem; border-radius: 4px; }
  a { color: #0b5394; }
  footer { margin-top: 3rem; font-size: .85rem; color: #777; border-top: 1px solid #eee; padding-top: 1rem; }
</style>
</head>
<body>
<article>
<h1>${title}</h1>
${note.content}
</article>
<footer>উৎস: প্রশ্ন-ব্যাংক অ্যাপের ‘${title}’ অধ্যায়-নোট।</footer>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=600",
    },
  });
}
