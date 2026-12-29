import Link from "next/link";
import { bn } from "@/lib/format";
import type { PaperSummary } from "@/lib/papers";

const counts = (p: PaperSummary) =>
  [p.mcq && `MCQ ${bn(p.mcq)}টি`, p.written && `লিখিত ${bn(p.written)}টি`]
    .filter(Boolean)
    .join(", ") || "এখনো প্রশ্ন নেই";

/** প্রশ্নব্যাংকের নাম ধরে সাজানো প্রশ্নপত্রের তালিকা */
export function PaperList({ papers, heading }: { papers: PaperSummary[]; heading: "h2" | "h3" }) {
  const Heading = heading;
  const banks = new Map<string, PaperSummary[]>();
  for (const paper of papers) banks.set(paper.bank, [...(banks.get(paper.bank) ?? []), paper]);
  return (
    <div className="grid gap-8">
      {[...banks].map(([bank, list]) => (
        <section key={bank}>
          <Heading className="rounded-md bg-omr-tint px-4 py-2 text-lg">{bank}</Heading>
          <ul className="divide-y divide-omr-line border-b border-omr-line">
            {list.map((paper) => (
              <li key={paper.id}>
                <Link
                  href={`/banks/${paper.id}`}
                  className="flex flex-wrap items-center justify-between gap-x-4 px-2 py-3 hover:bg-omr-tint"
                >
                  <span className="font-semibold">{paper.title}</span>
                  <span className="text-sm text-muted">{counts(paper)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
