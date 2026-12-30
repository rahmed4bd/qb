import Link from "next/link";
import { Search, X } from "lucide-react";
import { CategoryNav } from "@/components/category-nav";
import { bn } from "@/lib/format";
import { withQuery, type FilterValues } from "@/lib/params";
import type { Place, SubjectNode } from "@/lib/taxonomy";

/**
 * প্রশ্ন-ব্রাউজারের বাম-পাশের ফিল্টার-প্যানেল: চাকরি-পরীক্ষা, বিষয়, বছর, সাজানো ও খোঁজা।
 * সম্পূর্ণ লিংক-ভিত্তিক (কোনো ক্লায়েন্ট-জাভাস্ক্রিপ্ট নেই) — প্রতিটি নির্বাচন URL-এ বসে,
 * তাই ভাগ-করা বা পেছনে-ফেরাও সহজ। ফন্ট/রঙ অ্যাপের বর্তমান টোকেনই।
 */

type BankFacet = { bank: string; count: number };
type BankGroup = { title: string; banks: BankFacet[] };
type YearFacet = { year: number | null; count: number };

const SORTS = [
  ["book", "বইয়ের ক্রম"],
  ["new", "নতুন যোগ আগে"],
  ["old", "পুরনো আগে"],
] as const;

/** OMR-বৃত্ত: নির্বাচিত হলে ভরাট */
function Dot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`size-3 flex-none rounded-full border-[1.5px] ${on ? "border-ink bg-ink" : "border-omr-mark"}`}
    />
  );
}

function Group({
  title,
  clearHref,
  children,
}: {
  title: string;
  clearHref?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-omr-line bg-white">
      <h3 className="flex items-center justify-between bg-omr-tint px-3 py-2 text-sm font-bold text-omr">
        {title}
        {clearHref && (
          <Link href={clearHref} className="flex items-center text-xs font-normal hover:underline">
            <X className="size-3.5" aria-hidden />
            মুছুন
          </Link>
        )}
      </h3>
      <div className="p-1.5">{children}</div>
    </section>
  );
}

function Row({ href, on, label, count }: { href: string; on: boolean; label: string; count?: number }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className="flex min-h-10 items-center gap-2.5 rounded-md px-2 py-1 leading-snug hover:bg-omr-tint aria-[current=page]:font-semibold aria-[current=page]:text-omr"
    >
      <Dot on={on} />
      <span className="min-w-0 flex-1">{label}</span>
      {count !== undefined && (
        <span className="text-sm font-normal tabular-nums text-muted">{bn(count)}</span>
      )}
    </Link>
  );
}

export function BrowseSidebar({
  path,
  values,
  banks,
  years,
  subjects,
  place,
  extraBanks = [],
}: {
  path: string;
  values: FilterValues;
  banks: BankFacet[];
  years: YearFacet[];
  subjects: SubjectNode[];
  place: Place;
  /** অতিরিক্ত গোনা-গ্রুপ (যেমন বিশ্ববিদ্যালয়) */
  extraBanks?: BankGroup[];
}) {
  const currentBank = values.bank ?? "";
  const currentYear = values.year ?? "";
  const currentOrder = values.order || "book";
  /** নির্বাচন বদলালে পৃষ্ঠা এক-এ ফেরে; খোঁজা-লেখা অটুট থাকে */
  const pick = (patch: Partial<FilterValues>) =>
    withQuery(path, { ...values, ...patch });

  return (
    <div className="flex flex-col gap-3">
      <Group title="খুঁজুন">
        <form action={path} className="flex items-center gap-1.5 p-1.5">
          <input
            type="search"
            name="q"
            defaultValue={values.q}
            placeholder="প্রশ্ন বা টপিক লিখুন…"
            aria-label="প্রশ্ন খুঁজুন"
            className="min-w-0 flex-1 rounded-md border border-omr-mark bg-white px-2.5 py-1.5 text-sm"
          />
          {currentBank && <input type="hidden" name="bank" value={currentBank} />}
          {values.subject && <input type="hidden" name="subject" value={values.subject} />}
          {values.topic && <input type="hidden" name="topic" value={values.topic} />}
          {values.category && <input type="hidden" name="category" value={values.category} />}
          {currentYear && <input type="hidden" name="year" value={currentYear} />}
          {values.order && <input type="hidden" name="order" value={values.order} />}
          <button type="submit" className="btn btn-line btn-sm">
            <Search className="size-4" aria-hidden />
            <span className="sr-only">খুঁজুন</span>
          </button>
        </form>
      </Group>

      <Group title="সকল চাকরি পরীক্ষা" clearHref={currentBank ? pick({ bank: "" }) : undefined}>
        {banks.map((b) => (
          <Row
            key={b.bank}
            href={pick({ bank: currentBank === b.bank ? "" : b.bank })}
            on={currentBank === b.bank}
            label={b.bank}
            count={b.count}
          />
        ))}
      </Group>

      {extraBanks.map((group) => (
        <Group key={group.title} title={group.title}>
          {group.banks.map((b) => (
            <Row
              key={b.bank}
              href={pick({ bank: currentBank === b.bank ? "" : b.bank })}
              on={currentBank === b.bank}
              label={b.bank}
              count={b.count}
            />
          ))}
        </Group>
      ))}

      <Group title="সকল বিষয়">
        <CategoryNav
          subjects={subjects}
          place={place}
          showCounts={!values.category && !values.type && !values.level}
          hrefFor={(subjectId, topicId) =>
            pick({
              q: "",
              subject: subjectId ? String(subjectId) : "",
              topic: topicId ? String(topicId) : "",
            })
          }
        />
      </Group>

      <Group title="সকল বছর" clearHref={currentYear ? pick({ year: "" }) : undefined}>
        {years
          .filter((y): y is { year: number; count: number } => y.year !== null)
          .map((y) => (
            <Row
              key={y.year}
              href={pick({ year: currentYear === String(y.year) ? "" : String(y.year) })}
              on={currentYear === String(y.year)}
              label={bn(y.year)}
              count={y.count}
            />
          ))}
      </Group>

      <Group title="সাজান">
        {SORTS.map(([value, label]) => (
          <Row
            key={value}
            href={pick({ order: currentOrder === value || value === "book" ? "" : value })}
            on={currentOrder === value}
            label={label}
          />
        ))}
      </Group>
    </div>
  );
}
