/**
 * উইকিপিডিয়া-ধাঁচের সেকশন-ব্যবস্থার সহায়ক: নোটের HTML-কে h2/h3-ভিত্তিক
 * সেকশনে ভাগ করা, সেকশন-শরীর বদলে জোড়া লাগানো। অ্যাঙ্কর সবসময়
 * অবস্থানভিত্তিক (`s0`, `s1`, …) — সংরক্ষিত HTML-এ id থাকুক বা না থাকুক,
 * রেন্ডার ও API দুই জায়গায় একই নিয়মে গণনা হয়, তাই অ্যাঙ্কর কখনো ভাঙে না।
 */

export type NoteSection = {
  /** অবস্থানভিত্তিক অ্যাঙ্কর — s0, s1, s2, … */
  anchor: string;
  level: 2 | 3;
  /** শিরোনামের ভেতরের HTML */
  headingHtml: string;
  /** শিরোনামের পর থেকে পরের শিরোনাম পর্যন্ত HTML */
  body: string;
};

export type NoteStructure = {
  /** প্রথম h2-এর আগের অংশ (থাকলে) */
  intro: string;
  sections: NoteSection[];
};

const HEAD_RE = /<h([23])((?:\s[^<>]*)?)>([\s\S]*?)<\/h\1>/g;

type Mark = { start: number; end: number; level: 2 | 3; inner: string; attrs: string };

function headMarks(content: string): Mark[] {
  const marks: Mark[] = [];
  HEAD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HEAD_RE.exec(content))) {
    marks.push({
      start: match.index,
      end: match.index + match[0].length,
      level: Number(match[1]) as 2 | 3,
      attrs: match[2],
      inner: match[3],
    });
  }
  return marks;
}

function sectionize(content: string): { intro: string; sections: NoteSection[]; marks: Mark[] } {
  const marks = headMarks(content);
  const sections = marks.map((mark, i) => ({
    anchor: `s${i}`,
    level: mark.level,
    headingHtml: mark.inner,
    body: content.slice(mark.end, marks[i + 1]?.start ?? content.length),
  }));
  return { intro: content.slice(0, marks[0]?.start ?? content.length), sections, marks };
}

/** নোট-HTML ভেঙে সূচিপত্র ও সেকশন বানানো */
export function noteStructure(content: string): NoteStructure {
  const { intro, sections } = sectionize(content);
  return { intro, sections };
}

/** শিরোনামগুলোর সূচিপত্র (ট্যাগ ছাড়া লেখা) */
export function noteTocEntries(content: string): { anchor: string; level: 2 | 3; text: string }[] {
  return noteStructure(content).sections.map((section) => ({
    anchor: section.anchor,
    level: section.level,
    text: section.headingHtml.replace(/<[^>]+>/g, "").trim(),
  }));
}

/**
 * অ্যাঙ্কর s{n}-এর সেকশনের শরীর বদলে নতুন HTML বসানো। শিরোনাম অক্ষত থাকে।
 * অ্যাঙ্কর না মিললে null — কলার 404 দিবে।
 */
export function replaceSectionBody(content: string, anchor: string, newBody: string): string | null {
  const match = /^s(\d{1,3})$/.exec(anchor);
  if (!match) return null;
  const index = Number(match[1]);
  const { marks } = sectionize(content);
  const mark = marks[index];
  if (!mark) return null;
  const rest = marks[index + 1]?.start ?? content.length;
  return content.slice(0, mark.end) + newBody + content.slice(rest);
}
