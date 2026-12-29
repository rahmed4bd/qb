"use client";

import { useId } from "react";
import { NEW, NO_CATEGORY, type CategoryValue } from "@/lib/category";
import type { FormTaxonomy } from "@/lib/taxonomy";

/** ক্যাটাগরি → সাব-ক্যাটাগরি → টপিক, একটির পর একটি বাছাই */
export function CategoryPicker({
  value,
  onChange,
  taxonomy,
  allowNew,
  required,
  stacked,
  errors = {},
  emptyLabel = "বেছে নিন",
}: {
  value: CategoryValue;
  onChange: (value: CategoryValue) => void;
  taxonomy: FormTaxonomy;
  /** অ্যাডমিন এখান থেকেই নতুন সাব-ক্যাটাগরি বা টপিক তৈরি করতে পারেন */
  allowNew: boolean;
  required?: boolean;
  stacked?: boolean;
  errors?: Record<string, string>;
  emptyLabel?: string;
}) {
  const uid = useId();
  const subject = taxonomy.subjects.find((s) => s.id === value.subjectId);
  const topic = subject?.topics.find((t) => t.id === value.topicId);
  const children = topic?.children ?? [];
  const optional = <span className="font-normal text-muted">(ঐচ্ছিক)</span>;

  const problem = (name: string) =>
    errors[name] && (
      <p id={`${uid}-${name}`} className="mt-1 text-sm font-medium text-wrong">
        {errors[name]}
      </p>
    );
  const invalid = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${uid}-${name}` : undefined,
  });

  return (
    <div className={`grid gap-4 ${stacked ? "" : "sm:grid-cols-3"}`}>
      <div>
        <label className="label" htmlFor={`${uid}-a`}>
          ক্যাটাগরি {!required && optional}
        </label>
        <select
          id={`${uid}-a`}
          className="field"
          value={value.subjectId}
          onChange={(e) => onChange({ ...NO_CATEGORY, subjectId: Number(e.target.value) })}
          {...invalid("subjectId")}
        >
          <option value={0}>{emptyLabel}</option>
          {taxonomy.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {problem("subjectId")}
      </div>

      <div>
        <label className="label" htmlFor={`${uid}-b`}>
          সাব-ক্যাটাগরি {optional}
        </label>
        <select
          id={`${uid}-b`}
          className="field"
          disabled={!subject}
          value={value.topicId}
          onChange={(e) =>
            onChange({
              ...NO_CATEGORY,
              subjectId: value.subjectId,
              topicId: Number(e.target.value),
            })
          }
          {...invalid("topic")}
        >
          <option value={0}>{subject ? "বেছে নিন" : "আগে ক্যাটাগরি বাছুন"}</option>
          {subject?.topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
          {allowNew && subject && <option value={NEW}>+ নতুন সাব-ক্যাটাগরি</option>}
        </select>
        {value.topicId === NEW && (
          <input
            className="field mt-2"
            aria-label="নতুন সাব-ক্যাটাগরির নাম"
            placeholder="নতুন নাম লিখুন"
            maxLength={80}
            value={value.topicName}
            onChange={(e) => onChange({ ...value, topicName: e.target.value })}
            {...invalid("topic")}
          />
        )}
        {problem("topic")}
      </div>

      <div>
        <label className="label" htmlFor={`${uid}-c`}>
          টপিক {optional}
        </label>
        <select
          id={`${uid}-c`}
          className="field"
          disabled={value.topicId === 0 || (children.length === 0 && !allowNew)}
          value={value.subTopicId}
          onChange={(e) =>
            onChange({ ...value, subTopicId: Number(e.target.value), subTopicName: "" })
          }
          {...invalid("subTopic")}
        >
          <option value={0}>
            {value.topicId === 0
              ? "আগে সাব-ক্যাটাগরি বাছুন"
              : children.length === 0
                ? "এখনো টপিক নেই"
                : "বেছে নিন"}
          </option>
          {children.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          {allowNew && value.topicId !== 0 && <option value={NEW}>+ নতুন টপিক</option>}
        </select>
        {value.subTopicId === NEW && (
          <input
            className="field mt-2"
            aria-label="নতুন টপিকের নাম"
            placeholder="নতুন নাম লিখুন"
            maxLength={80}
            value={value.subTopicName}
            onChange={(e) => onChange({ ...value, subTopicName: e.target.value })}
            {...invalid("subTopic")}
          />
        )}
        {problem("subTopic")}
      </div>
    </div>
  );
}
