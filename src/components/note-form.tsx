"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type FormSubject = { id: number; name: string; topics: { id: number; name: string }[] };

type Props = {
  subjects: FormSubject[];
  noteId?: number;
  initial: {
    subjectId: number | 0;
    topicId: number | 0;
    title: string;
    content: string;
    published: boolean;
  };
};

/** অ্যাডমিনের অধ্যায়-নোট লেখার ফর্ম (HTML-এ সরাসরি) */
export function NoteForm({ subjects, noteId, initial }: Props) {
  const router = useRouter();
  const [subjectId, setSubjectId] = useState(initial.subjectId);
  const [topicId, setTopicId] = useState(initial.topicId);
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState(initial.content);
  const [published, setPublished] = useState(initial.published);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const chosen = subjects.find((s) => s.id === subjectId);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(noteId ? `/api/admin/notes/${noteId}` : "/api/admin/notes", {
        method: noteId ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subjectId,
          topicId: topicId || 0,
          title,
          content,
          published,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "সমস্যা হয়েছে, একটু পরে চেষ্টা করুন।");
        return;
      }
      router.push(`/notes/${data.id}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!noteId || !confirm("নোটটি সত্যিই মুছে ফেলবেন?")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/notes/${noteId}`, { method: "DELETE" });
      if (response.ok) {
        router.push("/questions");
        router.refresh();
        return;
      }
      const data = await response.json().catch(() => null);
      setError(data?.error ?? "মুছতে সমস্যা হয়েছে।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="note-subject">
            ক্যাটাগরি
          </label>
          <select
            id="note-subject"
            className="field"
            value={subjectId}
            onChange={(e) => {
              setSubjectId(Number(e.target.value));
              setTopicId(0);
            }}
          >
            <option value={0}>— বেছে নিন —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="note-topic">
            টপিক / অধ্যায় (খালি রাখলে পুরো ক্যাটাগরির নোট)
          </label>
          <select
            id="note-topic"
            className="field"
            value={topicId}
            onChange={(e) => setTopicId(Number(e.target.value))}
            disabled={!chosen}
          >
            <option value={0}>— পুরো ক্যাটাগরি —</option>
            {chosen?.topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="note-title">
          শিরোনাম
        </label>
        <input
          id="note-title"
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="যেমন: সমাসের আদ্যোপান্ত"
        />
      </div>

      <div>
        <label className="label" htmlFor="note-content">
          ভেতরের লেখা (HTML; h2/h3/p/ul/table/details ব্যবহার করা যায়)
        </label>
        <textarea
          id="note-content"
          className="field min-h-80 font-mono text-sm"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          spellCheck={false}
        />
      </div>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
        />
        প্রকাশিত
      </label>

      {error && (
        <p className="text-sm text-wrong" role="alert">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          সংরক্ষণ করুন
        </button>
        {noteId && (
          <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
            মুছে ফেলুন
          </button>
        )}
      </div>
    </form>
  );
}
