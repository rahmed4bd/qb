import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { EditorProvider } from "@/components/editor-context";
import { QuestionItem } from "@/components/question-item";
import type { SessionUser } from "@/lib/auth";
import { bn } from "@/lib/format";
import { canEdit, savedIds, type QuestionView } from "@/lib/questions";
import { formTaxonomy, getTaxonomy } from "@/lib/taxonomy";

export type GroupLevel = "subject" | "topic" | "subTopic";

type Head = { level: GroupLevel; name: string; href: string; addHref: string };
type Group = { heads: Head[]; first: number; rows: QuestionView[] };

function headOf(level: GroupLevel, q: QuestionView, before?: QuestionView): Head {
  const query = new URLSearchParams({ subject: String(q.subjectId) });
  const topicId = level === "topic" ? q.topicId : level === "subTopic" ? q.subTopicId : null;
  if (topicId) query.set("topic", String(topicId));
  // সাব-ক্যাটাগরি ছাড়া প্রশ্ন সবার শেষে আসে; আগেরটির নিচে মিশে না যেতে আলাদা শিরোনাম
  const rest =
    level === "topic" && before?.subjectId === q.subjectId && before.topic ? "অন্যান্য" : "";
  return {
    level,
    name: q[level] || rest,
    href: `/questions?${query}`,
    addHref: `/questions/new?${query}`,
  };
}

/** একই ক্যাটাগরি ও সাব-ক্যাটাগরির প্রশ্নগুলো এক শিরোনামের নিচে */
function groupRows(rows: QuestionView[], first: number, levels: GroupLevel[]): Group[] {
  const groups: Group[] = [];
  rows.forEach((q, i) => {
    const before = rows[i - 1];
    const changed = before ? levels.findIndex((level) => q[level] !== before[level]) : 0;
    if (!before || changed >= 0) {
      const heads = levels.slice(Math.max(0, changed)).map((level) => headOf(level, q, before));
      groups.push({ heads: heads.filter((h) => h.name), first: first + i, rows: [] });
    }
    groups[groups.length - 1].rows.push(q);
  });
  return groups;
}

export async function QuestionList({
  rows,
  first,
  user,
  groupBy = ["subject", "topic"],
}: {
  rows: QuestionView[];
  /** প্রথম প্রশ্নের ক্রমিক */
  first: number;
  user: SessionUser | null;
  groupBy?: GroupLevel[];
}) {
  const saved = await savedIds(
    user,
    rows.map((r) => r.id),
  );
  const isAdmin = user?.role === "admin";
  const itemHeading = (["h2", "h3", "h4"] as const)[groupBy.length];

  const list = groupRows(rows, first, groupBy).map((group) => (
    <section key={group.first} className="group">
      {group.heads.map((head, i) => {
        const Heading = groupBy.indexOf(head.level) === 0 ? "h2" : "h3";
        const add = isAdmin && i === group.heads.length - 1 && (
          <Link
            href={head.addHref}
            aria-label={`‘${head.name}’-এ প্রশ্ন যুক্ত করুন`}
            className="btn btn-sm flex-none text-omr hover:bg-omr-tint"
          >
            <Plus className="size-4" aria-hidden />
            যুক্ত করুন
          </Link>
        );
        return head.level === "subject" ? (
          <div
            key={head.level}
            className="mt-12 flex items-center justify-between gap-3 rounded-md bg-omr-tint px-4 py-2 group-first:mt-0"
          >
            <Heading className="text-xl font-bold">
              <Link href={head.href} className="hover:text-omr">
                {head.name}
              </Link>
            </Heading>
            {add}
          </div>
        ) : (
          <div key={head.level} className="flex min-h-12 items-end justify-between gap-3 pt-4">
            <Heading className="pb-1 text-base font-semibold">
              <Link href={head.href} className="text-omr hover:underline">
                {head.name}
              </Link>
            </Heading>
            {add}
          </div>
        );
      })}
      <ol start={group.first} className="divide-y divide-omr-line border-b border-omr-line">
        {group.rows.map((q, i) => (
          <li key={q.id} className={`pb-5 ${i === 0 && group.heads.length > 0 ? "pt-2" : "pt-5"}`}>
            <QuestionItem
              question={q}
              number={group.first + i}
              saved={saved.has(q.id)}
              signedIn={!!user}
              editable={canEdit(user, q)}
              heading={itemHeading}
            />
          </li>
        ))}
      </ol>
    </section>
  ));

  if (!user) return list;
  return (
    <EditorProvider taxonomy={formTaxonomy(await getTaxonomy())} isAdmin={isAdmin}>
      {list}
    </EditorProvider>
  );
}

export function Pagination({
  page,
  pages,
  hrefFor,
}: {
  page: number;
  pages: number;
  hrefFor: (page: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="পৃষ্ঠা" className="mt-6 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className="btn btn-line">
          আগের পাতা
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted">
        পাতা {bn(page)} / {bn(pages)}
      </span>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} className="btn btn-line">
          পরের পাতা
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-omr-mark px-6 py-10 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>}
    </div>
  );
}
