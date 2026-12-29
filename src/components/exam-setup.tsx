"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TopicOptions } from "@/components/filter-bar";
import { api, errorText } from "@/lib/client";
import { bn } from "@/lib/format";
import type { FormTaxonomy } from "@/lib/taxonomy";

type Cell = { subjectId: number; topicId: number | null; categoryId: number; total: number };

export function ExamSetup({
  taxonomy,
  cells,
  initialSubject,
  initialTopic,
  initialCategory,
}: {
  taxonomy: FormTaxonomy;
  cells: Cell[];
  initialSubject: number;
  initialTopic: number;
  initialCategory: number;
}) {
  const router = useRouter();
  const [subjectId, setSubject] = useState(initialSubject);
  const [topicId, setTopic] = useState(initialTopic);
  const [categoryId, setCategory] = useState(initialCategory);
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState("10");
  const [negativeMark, setNegative] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // সাব-ক্যাটাগরি বাছলে তার ভেতরের টপিকগুলোর প্রশ্নও ধরা হয়
  const topic = taxonomy.subjects.flatMap((s) => s.topics).find((t) => t.id === topicId);
  const inside = [topicId, ...(topic?.children ?? []).map((c) => c.id)];
  const available = cells
    .filter(
      (c) =>
        (!subjectId || c.subjectId === subjectId) &&
        (!topicId || (c.topicId !== null && inside.includes(c.topicId))) &&
        (!categoryId || c.categoryId === categoryId),
    )
    .reduce((sum, c) => sum + c.total, 0);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: number }>("/api/exams", "POST", {
        subjectId,
        topicId,
        categoryId,
        count,
        minutes: Number(minutes),
        negativeMark,
      });
      router.push(`/exams/${id}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={start} className="grid gap-4 rounded-md border border-omr-mark p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="label">পরীক্ষা</span>
          <select
            className="field"
            value={categoryId}
            onChange={(e) => setCategory(Number(e.target.value))}
          >
            <option value={0}>সব পরীক্ষা</option>
            {taxonomy.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">ক্যাটাগরি</span>
          <select
            className="field"
            value={subjectId}
            onChange={(e) => {
              setSubject(Number(e.target.value));
              setTopic(0);
            }}
          >
            <option value={0}>সব ক্যাটাগরি</option>
            {taxonomy.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">সাব-ক্যাটাগরি</span>
          <select
            className="field"
            value={topicId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setTopic(id);
              const owner = taxonomy.subjects.find((s) =>
                s.topics.some((t) => t.id === id || t.children.some((c) => c.id === id)),
              );
              if (owner) setSubject(owner.id);
            }}
          >
            <option value={0}>সবগুলো</option>
            <TopicOptions subjects={taxonomy.subjects} subjectId={subjectId} />
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <label>
          <span className="label">প্রশ্ন সংখ্যা</span>
          <select
            className="field"
            value={count}
            onChange={(e) => {
              setCount(Number(e.target.value));
              setMinutes(e.target.value);
            }}
          >
            {[5, 10, 20, 30, 50, 100].map((n) => (
              <option key={n} value={n}>
                {bn(n)}টি
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">সময় (মিনিট)</span>
          <input
            className="field"
            type="number"
            min={1}
            max={180}
            required
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
        <label className="max-sm:col-span-2">
          <span className="label">ভুল উত্তরে কাটা যাবে</span>
          <select
            className="field"
            value={negativeMark}
            onChange={(e) => setNegative(Number(e.target.value))}
          >
            <option value={0}>কাটা যাবে না</option>
            <option value={0.25}>{bn(0.25)} নম্বর</option>
            <option value={0.5}>{bn(0.5)} নম্বর</option>
          </select>
        </label>
      </div>
      <p aria-live="polite" className="text-sm text-muted">
        {available === 0
          ? "এই বাছাইয়ে এখনো কোনো MCQ নেই। অন্য ক্যাটাগরি বা পরীক্ষা বেছে নিন।"
          : available < count
            ? `এই বাছাইয়ে ${bn(available)}টি MCQ আছে, তাই পরীক্ষা হবে ${bn(available)}টি প্রশ্নে।`
            : `এই বাছাইয়ে ${bn(available)}টি MCQ আছে।`}
      </p>
      {error && (
        <p role="alert" className="font-medium text-wrong">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || available === 0} className="btn btn-primary">
        {busy ? "প্রশ্নপত্র তৈরি হচ্ছে…" : "পরীক্ষা শুরু করুন"}
      </button>
    </form>
  );
}
