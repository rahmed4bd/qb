"use client";

import { BookOpen, ChevronDown, ChevronUp, Save, X } from "lucide-react";
import { InfinityLoader } from "@/components/logo";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api, errorText } from "@/lib/client";
import { bn } from "@/lib/format";

type LightTopic = { id: number; name: string; children: { id: number; name: string }[] };
type Subject = { id: number; name: string; topics: LightTopic[] };
type BrowseQ = { id: number; text: string; subject: string; topic: string | null; parent: { name: string | null } | null };

/** অ্যাডমিন সেট-বিল্ডার: টপিক-ট্রি → প্রশ্ন-তালিকা (মাল্টি-সিলেক্ট) → ক্রমবদ্ধ ট্রে → সেভ */
export function SetBuilder({ subjects }: { subjects: Subject[] }) {
  const router = useRouter();
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? 0);
  const [topicId, setTopicId] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ total: number; questions: BrowseQ[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Map<number, BrowseQ>>(new Map());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const subject = useMemo(() => subjects.find((s) => s.id === subjectId), [subjects, subjectId]);

  async function load(sid: number, tid: number | null, p: number) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ subjectId: String(sid) });
      if (tid) params.set("topicId", String(tid));
      params.set("page", String(p));
      const res = await fetch(`/api/admin/builder-questions?${params}`);
      if (!res.ok) throw new Error(`স্ট্যাটাস ${res.status}`);
      setData(await res.json());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }

  const first = !data;
  if (first && !loading && !error && subjectId) void load(subjectId, topicId, page);

  const toggle = (q: BrowseQ) => {
    setPicked((prev) => {
      const next = new Map(prev);
      if (next.has(q.id)) next.delete(q.id);
      else next.set(q.id, q);
      return next;
    });
  };
  const move = (id: number, dir: -1 | 1) => {
    const arr = [...picked.values()];
    const i = arr.findIndex((q) => q.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setPicked(new Map(arr.map((q) => [q.id, q])));
  };

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 50));

  async function save() {
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: number }>("/api/admin/sets", "POST", {
        title,
        description,
        questionIds: [...picked.keys()],
      });
      router.push("/admin/sets");
      void id;
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div>
        {/* সাবজেক্ট */}
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`btn text-sm ${s.id === subjectId ? "btn-primary" : "btn-ghost"}`}
              onClick={() => {
                setSubjectId(s.id);
                setTopicId(null);
                setPage(0);
                setData(null);
              }}
            >
              {s.name}
            </button>
          ))}
        </div>

        {/* টপিক-ট্রি */}
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-omr-line pt-3">
          <button
            type="button"
            className={`btn text-sm ${topicId === null ? "btn-primary" : "btn-ghost"}`}
            onClick={() => {
              setTopicId(null);
              setPage(0);
              setData(null);
            }}
          >
            সব
          </button>
          {subject?.topics.map((t) => (
            <span key={t.id} className="inline-flex items-center">
              <button
                type="button"
                className={`btn text-sm ${topicId === t.id ? "btn-primary" : "btn-ghost"}`}
                onClick={() => {
                  setTopicId(t.id);
                  setPage(0);
                  setData(null);
                }}
              >
                {t.name}
              </button>
              {t.children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`btn text-sm ${topicId === c.id ? "btn-primary" : "btn-ghost"}`}
                  onClick={() => {
                    setTopicId(c.id);
                    setPage(0);
                    setData(null);
                  }}
                >
                  {c.name}
                </button>
              ))}
            </span>
          ))}
        </div>

        {/* প্রশ্ন-তালিকা */}
        <div className="mt-4 border-t border-omr-line pt-3">
          {loading && <p className="flex items-center gap-2 text-slate-500"><InfinityLoader className="size-5" /> আনা হচ্ছে…</p>}
          {error && <p role="alert" className="font-medium text-wrong">{error}</p>}
          {data && !loading && (
            <>
              <p className="text-sm text-slate-500">মোট {bn(data.total)}টি প্রশ্ন{pages > 1 ? ` — পাতা ${bn(page + 1)}/${bn(pages)}` : ""}</p>
              <ul className="mt-2 divide-y divide-omr-line">
                {data.questions.map((q) => (
                  <li key={q.id} className="flex items-start gap-3 py-2">
                    <input
                      type="checkbox"
                      className="mt-1 size-5 accent-[var(--omr,#0f766e)]"
                      checked={picked.has(q.id)}
                      onChange={() => toggle(q)}
                      aria-label={`প্রশ্ন ${bn(q.id)} বাছাই`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] leading-snug">{q.text}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {q.subject}
                        {q.parent?.name ? ` › ${q.parent.name}` : ""}
                        {q.topic ? ` › ${q.topic}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <div className="mt-3 flex items-center gap-3">
                  <button type="button" className="btn btn-ghost text-sm" disabled={page === 0} onClick={() => { const p = page - 1; setPage(p); load(subjectId, topicId, p); }}>← আগের</button>
                  <button type="button" className="btn btn-ghost text-sm" disabled={page >= pages - 1} onClick={() => { const p = page + 1; setPage(p); load(subjectId, topicId, p); }}>পরের →</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ট্রে */}
      <aside className="h-fit rounded-xl border border-omr-line bg-slate-50 p-4 lg:sticky lg:top-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <BookOpen className="size-5" aria-hidden /> বাছাই-ট্রে ({bn(picked.size)})
        </h2>
        {picked.size === 0 ? (
          <p className="mt-2 text-sm text-slate-500">প্রশ্নের পাশের টিক দিয়ে বাছাই করুন — ক্লিকের ক্রমেই সেট সাজবে।</p>
        ) : (
          <ol className="mt-2 max-h-72 space-y-1 overflow-y-auto pr-1">
            {[...picked.values()].map((q, i) => (
              <li key={q.id} className="flex items-center gap-1 rounded-lg bg-white px-2 py-1.5 text-sm shadow-sm">
                <span className="w-6 flex-none text-center font-medium text-slate-500">{bn(i + 1)}</span>
                <span className="min-w-0 flex-1 truncate">{q.text}</span>
                <button type="button" aria-label="উপরে" className="p-1 text-slate-500 hover:text-omr" onClick={() => move(q.id, -1)}><ChevronUp className="size-4" aria-hidden /></button>
                <button type="button" aria-label="নিচে" className="p-1 text-slate-500 hover:text-omr" onClick={() => move(q.id, 1)}><ChevronDown className="size-4" aria-hidden /></button>
                <button type="button" aria-label="বাদ" className="p-1 text-slate-500 hover:text-wrong" onClick={() => toggle(q)}><X className="size-4" aria-hidden /></button>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-4 space-y-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="সেটের নাম, যেমন: ধ্বনি পরিবর্তন — সব পরীক্ষা"
            className="w-full rounded-lg border border-omr-line px-3 py-2"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="বিবরণ (ঐচ্ছিক)"
            rows={2}
            className="w-full rounded-lg border border-omr-line px-3 py-2"
          />
          <button
            type="button"
            className="btn btn-primary w-full justify-center"
            disabled={busy || picked.size === 0 || !title.trim()}
            onClick={save}
          >
            <Save className="size-5" aria-hidden /> {busy ? "সেভ হচ্ছে…" : "সেট সেভ করুন"}
          </button>
          {error && <p role="alert" className="text-sm font-medium text-wrong">{error}</p>}
        </div>
      </aside>
    </div>
  );
}
