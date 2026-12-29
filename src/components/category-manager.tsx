"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { DeleteButton } from "@/components/delete-button";
import { api, errorText } from "@/lib/client";
import { bn } from "@/lib/format";
import type { LeafNode, SubjectNode } from "@/lib/taxonomy";

type Kind = "subjects" | "topics" | "categories";

const NOT_EMPTY = "এর অধীনে কোনো প্রশ্ন না থাকলেই কেবল মোছা যাবে।";

/** একটি নাম: নাম বদল ও মোছা */
function TermRow({
  kind,
  term,
  deleteDetail,
  title,
  action,
}: {
  kind: Kind;
  term: LeafNode;
  deleteDetail: string;
  /** নামের জায়গায় অন্য কিছু (যেমন খোলা-বন্ধের বোতাম) */
  title?: ReactNode;
  action?: ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "");
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/terms/${kind}/${term.id}`, "PATCH", { name });
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  }

  if (editing) {
    return (
      <form onSubmit={save} className="flex flex-wrap gap-2 py-1">
        <input
          name="name"
          defaultValue={term.name}
          aria-label={`‘${term.name}’-এর নতুন নাম`}
          autoFocus
          maxLength={80}
          className="field min-w-40 flex-1"
        />
        <button type="submit" disabled={busy} className="btn btn-primary">
          সেভ
        </button>
        <button type="button" className="btn btn-line" onClick={() => setEditing(false)}>
          বাতিল
        </button>
        {error && (
          <p role="alert" className="w-full text-sm font-medium text-wrong">
            {error}
          </p>
        )}
      </form>
    );
  }
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-2">
      {title ?? <span className="font-medium">{term.name}</span>}
      <span className="text-sm text-muted">{bn(term.total)}টি প্রশ্ন</span>
      <span className="ml-auto flex flex-wrap">
        {action}
        <button
          type="button"
          className="btn btn-sm text-omr hover:bg-omr-tint"
          onClick={() => {
            setError("");
            setEditing(true);
          }}
        >
          নাম বদলান
        </button>
        <DeleteButton
          endpoint={`/api/admin/terms/${kind}/${term.id}`}
          title={`‘${term.name}’ মুছবেন?`}
          detail={deleteDetail}
        />
      </span>
    </div>
  );
}

function AddTerm({
  kind,
  extra,
  placeholder,
  autoFocus,
  onAdded,
}: {
  kind: Kind;
  extra?: { subjectId?: number; parentId?: number };
  placeholder: string;
  autoFocus?: boolean;
  onAdded?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/terms/${kind}`, "POST", {
        name: new FormData(form).get("name"),
        ...extra,
      });
      form.reset();
      onAdded?.();
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  }

  return (
    <form onSubmit={add} className="flex flex-wrap gap-2 py-2">
      <input
        name="name"
        aria-label={placeholder}
        placeholder={placeholder}
        autoFocus={autoFocus}
        maxLength={80}
        className="field min-w-40 flex-1"
      />
      <button type="submit" disabled={busy} className="btn btn-primary">
        যোগ করুন
      </button>
      {error && (
        <p role="alert" className="w-full text-sm font-medium text-wrong">
          {error}
        </p>
      )}
    </form>
  );
}

function TopicBlock({ topic, subject }: { topic: SubjectNode["topics"][number]; subject: string }) {
  const [adding, setAdding] = useState(false);
  const inside = topic.children.length > 0 ? " ভেতরের টপিকগুলোও মুছে যাবে।" : "";
  return (
    <li>
      <TermRow
        kind="topics"
        term={topic}
        deleteDetail={`${bn(topic.total)}টি প্রশ্ন মুছবে না, ‘${subject}’ ক্যাটাগরিতে থেকে যাবে।${inside}`}
        action={
          <button
            type="button"
            aria-expanded={adding}
            aria-label={`‘${topic.name}’-এর ভেতরে টপিক যোগ`}
            className="btn btn-sm text-omr hover:bg-omr-tint"
            onClick={() => setAdding(!adding)}
          >
            <Plus className="size-4" aria-hidden />
            টপিক
          </button>
        }
      />
      {(topic.children.length > 0 || adding) && (
        <ul className="mb-2 ml-1 border-l border-omr-line pl-4 text-sm">
          {topic.children.map((c) => (
            <li key={c.id}>
              <TermRow
                kind="topics"
                term={c}
                deleteDetail={`${bn(c.total)}টি প্রশ্ন মুছবে না, ‘${topic.name}’ সাব-ক্যাটাগরিতে থেকে যাবে।`}
              />
            </li>
          ))}
          {adding && (
            <li>
              <AddTerm
                kind="topics"
                extra={{ parentId: topic.id }}
                placeholder="নতুন টপিকের নাম"
                autoFocus
                onAdded={() => setAdding(false)}
              />
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

/** ক্যাটাগরি, তার ভেতরে সাব-ক্যাটাগরি, তার ভেতরে টপিক */
export function CategoryManager({ subjects }: { subjects: SubjectNode[] }) {
  const [open, setOpen] = useState(subjects[0]?.id ?? 0);
  return (
    <section>
      <h2 className="text-xl">ক্যাটাগরি ও সাব-ক্যাটাগরি</h2>
      <ul className="mt-3 divide-y divide-omr-line border-y border-omr-line">
        {subjects.map((s) => (
          <li key={s.id} className="py-1">
            <TermRow
              kind="subjects"
              term={s}
              deleteDetail={NOT_EMPTY}
              title={
                <button
                  type="button"
                  aria-expanded={open === s.id}
                  onClick={() => setOpen(open === s.id ? 0 : s.id)}
                  className="flex min-h-11 items-center gap-1.5 text-left text-lg font-semibold hover:text-omr"
                >
                  <ChevronRight
                    className={`size-5 flex-none text-omr transition-transform ${open === s.id ? "rotate-90" : ""}`}
                    aria-hidden
                  />
                  {s.name}
                </button>
              }
            />
            {open === s.id && (
              <div className="mb-3 ml-2.5 border-l border-omr-line pl-4">
                {s.topics.length > 0 ? (
                  <ul>
                    {s.topics.map((t) => (
                      <TopicBlock key={t.id} topic={t} subject={s.name} />
                    ))}
                  </ul>
                ) : (
                  <p className="py-2 text-sm text-muted">এখনো কোনো সাব-ক্যাটাগরি নেই।</p>
                )}
                <AddTerm
                  kind="topics"
                  extra={{ subjectId: s.id }}
                  placeholder={`‘${s.name}’-এর নতুন সাব-ক্যাটাগরি`}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <AddTerm kind="subjects" placeholder="নতুন ক্যাটাগরির নাম" />
      </div>
    </section>
  );
}

export function ExamManager({ exams }: { exams: LeafNode[] }) {
  return (
    <section>
      <h2 className="text-xl">পরীক্ষা</h2>
      <ul className="mt-3 divide-y divide-omr-line border-y border-omr-line">
        {exams.map((exam) => (
          <li key={exam.id} className="py-1">
            <TermRow kind="categories" term={exam} deleteDetail={NOT_EMPTY} />
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <AddTerm kind="categories" placeholder="নতুন পরীক্ষার নাম" />
      </div>
    </section>
  );
}
