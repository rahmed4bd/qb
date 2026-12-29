import Link from "next/link";
import { bn } from "@/lib/format";
import type { Place, SubjectNode } from "@/lib/taxonomy";

function Row({
  href,
  name,
  count,
  open,
  current,
}: {
  href: string;
  name: string;
  count: number | null;
  /** এই ধাপটি খোলা আছে; OMR শিটের মতো বৃত্ত ভরাট হয় */
  open: boolean;
  current: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="flex min-h-10 items-center gap-2.5 rounded-md px-2 py-1 leading-snug hover:bg-omr-tint aria-[current=page]:font-semibold aria-[current=page]:text-omr"
    >
      <span
        aria-hidden
        className={`size-3 flex-none rounded-full border-[1.5px] ${open ? "border-ink bg-ink" : "border-omr-mark"}`}
      />
      <span className="min-w-0 flex-1">{name}</span>
      {count !== null && (
        <span className="text-sm font-normal tabular-nums text-muted">{bn(count)}</span>
      )}
    </Link>
  );
}

/** ক্যাটাগরি → সাব-ক্যাটাগরি → টপিক; যেটি খোলা, শুধু তার ভেতরটা দেখায় */
export function CategoryNav({
  subjects,
  place,
  hrefFor,
  showCounts,
}: {
  subjects: SubjectNode[];
  place: Place;
  hrefFor: (subjectId?: number, topicId?: number) => string;
  showCounts: boolean;
}) {
  const count = (n: number) => (showCounts ? n : null);
  const total = subjects.reduce((sum, s) => sum + s.published, 0);
  return (
    <nav aria-label="ক্যাটাগরি">
      <ul>
        <li>
          <Row
            href={hrefFor()}
            name="সব ক্যাটাগরি"
            count={count(total)}
            open={!place.subject}
            current={!place.subject}
          />
        </li>
        {subjects.map((s) => {
          const inSubject = s.id === place.subject?.id;
          return (
            <li key={s.id}>
              <Row
                href={hrefFor(s.id)}
                name={s.name}
                count={count(s.published)}
                open={inSubject}
                current={inSubject && !place.topic}
              />
              {inSubject && s.topics.length > 0 && (
                <ul className="mb-2 ml-[0.8125rem] border-l border-omr-line pl-3 text-sm">
                  {s.topics.map((t) => {
                    const inTopic = t.id === place.topic?.id;
                    return (
                      <li key={t.id}>
                        <Row
                          href={hrefFor(s.id, t.id)}
                          name={t.name}
                          count={count(t.published)}
                          open={inTopic}
                          current={inTopic && !place.subTopic}
                        />
                        {inTopic && t.children.length > 0 && (
                          <ul className="mb-1 ml-[0.8125rem] border-l border-omr-line pl-3">
                            {t.children.map((c) => (
                              <li key={c.id}>
                                <Row
                                  href={hrefFor(s.id, c.id)}
                                  name={c.name}
                                  count={count(c.published)}
                                  open={c.id === place.subTopic?.id}
                                  current={c.id === place.subTopic?.id}
                                />
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
