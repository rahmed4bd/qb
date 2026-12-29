"use client";

import { ChevronDown, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { DIFFICULTY_LABEL, STATUS_LABEL } from "@/lib/format";
import type { FilterValues } from "@/lib/params";
import type { FormTaxonomy } from "@/lib/taxonomy";

/**
 * সাব-ক্যাটাগরি, আর তার নিচে একটু ভেতরে ঢুকিয়ে টপিক। ক্যাটাগরি বাছা না থাকলে সবগুলোই
 * নিজ নিজ ক্যাটাগরির নামের নিচে দেখায়, তাই সরাসরি সাব-ক্যাটাগরিও বাছা যায়।
 */
export function TopicOptions({
  subjects,
  subjectId,
}: {
  subjects: FormTaxonomy["subjects"];
  subjectId: number;
}) {
  const options = (subject: FormTaxonomy["subjects"][number]) =>
    subject.topics.map((t) => (
      <Fragment key={t.id}>
        <option value={t.id}>{t.name}</option>
        {t.children.map((c) => (
          <option key={c.id} value={c.id}>
            {`\u00a0\u00a0\u00a0– ${c.name}`}
          </option>
        ))}
      </Fragment>
    ));
  const chosen = subjects.find((s) => s.id === subjectId);
  if (chosen) return options(chosen);
  return subjects
    .filter((s) => s.topics.length > 0)
    .map((s) => (
      <optgroup key={s.id} label={s.name}>
        {options(s)}
      </optgroup>
    ));
}

export function FilterBar({
  action,
  values,
  taxonomy,
  manage = false,
}: {
  action: string;
  values: FilterValues;
  taxonomy: FormTaxonomy;
  /** অ্যাডমিনের তালিকা: অবস্থা ও সাজানোর বাছাইও থাকে */
  manage?: boolean;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [more, setMore] = useState(
    [values.category, values.type, values.level, values.status, values.order].some(Boolean),
  );
  // পাশের মেনু বা ‘পেছনে’ বোতামে ঠিকানা বদলালে ঘরগুলোও মিলিয়ে নেওয়া
  useEffect(() => {
    for (const [name, value] of Object.entries(values)) {
      const input = form.current?.elements.namedItem(name);
      if (input instanceof HTMLSelectElement) input.value = value;
      else if (input instanceof HTMLInputElement && input !== document.activeElement) {
        input.value = value;
      }
    }
  }, [values]);

  function apply(changed?: string) {
    if (!form.current) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form.current)) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    }
    // সাব-ক্যাটাগরি আগের ক্যাটাগরির, তাই ক্যাটাগরি বদলালে সেটি আর খাটে না
    if (changed === "subject") params.delete("topic");
    const query = params.toString();
    start(() => router.push(query ? `${action}?${query}` : action));
  }

  const select = (name: keyof FilterValues, label: string, options: ReactNode) => (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <select
        name={name}
        defaultValue={values[name]}
        onChange={() => apply(name)}
        className="field"
      >
        {options}
      </select>
    </label>
  );
  const entries = (list: [string, string][]) =>
    list.map(([value, text]) => (
      <option key={value} value={value}>
        {text}
      </option>
    ));

  return (
    <form
      ref={form}
      action={action}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className={`grid gap-3 transition-opacity ${pending ? "opacity-60" : ""}`}
    >
      <div className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={values.q}
          aria-label="প্রশ্ন খুঁজুন"
          placeholder="প্রশ্ন, অপশন বা টপিক লিখে খুঁজুন"
          className="field"
        />
        <button type="submit" className="btn btn-primary">
          <Search className="size-5" aria-hidden />
          <span className="max-sm:sr-only">খুঁজুন</span>
        </button>
      </div>

      <div className={`grid grid-cols-2 gap-3 ${manage ? "" : "lg:hidden"}`}>
        {select(
          "subject",
          "ক্যাটাগরি",
          <>
            <option value="">সব ক্যাটাগরি</option>
            {entries(taxonomy.subjects.map((s) => [String(s.id), s.name]))}
          </>,
        )}
        {select(
          "topic",
          "সাব-ক্যাটাগরি",
          <>
            <option value="">সবগুলো</option>
            {manage && <option value="none">যেগুলোতে বসানো হয়নি</option>}
            <TopicOptions subjects={taxonomy.subjects} subjectId={Number(values.subject)} />
          </>,
        )}
      </div>

      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore(!more)}
        className="flex min-h-10 items-center gap-1 justify-self-start font-semibold text-omr lg:hidden"
      >
        আরও ফিল্টার
        <ChevronDown
          className={`size-5 transition-transform ${more ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <div
        className={`grid-cols-2 gap-3 lg:grid ${manage ? "lg:grid-cols-5" : "lg:grid-cols-3"} ${more ? "grid" : "hidden"}`}
      >
        {select(
          "category",
          "পরীক্ষা",
          <>
            <option value="">সব পরীক্ষা</option>
            {entries(taxonomy.categories.map((c) => [String(c.id), c.name]))}
          </>,
        )}
        {select(
          "type",
          "ধরন",
          entries([
            ["", "MCQ ও লিখিত"],
            ["mcq", "শুধু MCQ"],
            ["written", "শুধু লিখিত"],
          ]),
        )}
        {select("level", "কঠিনতা", entries([["", "সব স্তর"], ...Object.entries(DIFFICULTY_LABEL)]))}
        {manage &&
          select("status", "অবস্থা", entries([["", "সব অবস্থা"], ...Object.entries(STATUS_LABEL)]))}
        {manage &&
          select(
            "order",
            "সাজানো",
            entries([
              ["", "ক্যাটাগরি ধরে"],
              ["new", "নতুনটি আগে"],
            ]),
          )}
      </div>
    </form>
  );
}
