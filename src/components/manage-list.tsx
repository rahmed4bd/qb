"use client";

import { FolderInput, Pencil, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CategoryPicker } from "@/components/category-picker";
import { useEditor } from "@/components/editor-context";
import { PaperPicker } from "@/components/paper-picker";
import { QuestionForm } from "@/components/question-form";
import {
  NO_CATEGORY,
  categoryPayload,
  categoryProblem,
  type CategoryValue,
} from "@/lib/category";
import { api, errorText } from "@/lib/client";
import { STATUS_LABEL, bn, pathText } from "@/lib/format";
import type { PaperChoice } from "@/lib/papers";
import type { QuestionView } from "@/lib/questions";

/** অ্যাডমিনের তালিকা: এক এক করে সম্পাদনা, কিংবা অনেকগুলো বাছাই করে একসঙ্গে কাজ */
export function ManageList({
  rows,
  first,
  papers,
}: {
  rows: QuestionView[];
  first: number;
  papers: PaperChoice[];
}) {
  const router = useRouter();
  const editor = useEditor();
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [editingId, setEditingId] = useState(0);
  const [place, setPlace] = useState<CategoryValue>(NO_CATEGORY);
  const [categoryId, setCategoryId] = useState(0);
  const [paper, setPaper] = useState({ paperId: 0, section: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attachDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);

  if (!editor) return null;
  const { taxonomy, notify } = editor;
  const chosen = rows.filter((q) => selected.has(q.id));
  const all = chosen.length === rows.length;
  const unpublished = chosen.some((q) => q.status !== "published");

  const toggle = (id: number) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  };

  /** ফর্ম খোলা বা বন্ধের পর ওই প্রশ্নটিই যেন পর্দায় থাকে */
  function openEditor(id: number, open: boolean) {
    flushSync(() => setEditingId(open ? id : 0));
    document.getElementById(`row-${id}`)?.scrollIntoView({ block: "nearest" });
  }

  async function run(body: object, done: (count: number) => string) {
    setBusy(true);
    setError("");
    try {
      const { count } = await api<{ count: number }>("/api/admin/questions", "POST", {
        ids: chosen.map((q) => q.id),
        ...body,
      });
      attachDialog.current?.close();
      deleteDialog.current?.close();
      setSelected(new Set());
      notify(done(count));
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }

  function attach() {
    const problem = Object.values(categoryProblem(place))[0];
    if (problem) {
      setError(problem);
      return;
    }
    const subject = taxonomy.subjects.find((s) => s.id === place.subjectId);
    const payload = categoryPayload(place, taxonomy);
    const exam = taxonomy.categories.find((c) => c.id === categoryId);
    const target = [
      papers.find((p) => p.id === paper.paperId)?.title,
      subject && pathText({ ...payload, subject: subject.name }),
      exam?.name,
    ]
      .filter(Boolean)
      .join(", ");
    void run(
      { action: "attach", categoryId, ...paper, ...payload },
      (n) => `${bn(n)}টি প্রশ্ন যুক্ত হয়েছে: ${target}`,
    );
  }

  return (
    <>
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 px-3 font-medium">
        <input
          type="checkbox"
          className="size-5 accent-ink"
          checked={all}
          onChange={() => setSelected(all ? new Set() : new Set(rows.map((q) => q.id)))}
        />
        এই পাতার সব বাছাই
      </label>

      <ol start={first} className="divide-y divide-omr-line border-y border-omr-line">
        {rows.map((q, i) => {
          const number = bn(first + i);
          if (q.id === editingId) {
            return (
              <li key={q.id} id={`row-${q.id}`} className="py-4">
                <div className="rounded-md border border-omr-mark p-4 sm:p-6">
                  <h2 className="mb-5 text-xl">{number} নম্বর প্রশ্ন সম্পাদনা</h2>
                  <QuestionForm
                    question={q}
                    taxonomy={taxonomy}
                    isAdmin
                    onDone={(message) => {
                      openEditor(q.id, false);
                      if (!message) return;
                      notify(message);
                      router.refresh();
                    }}
                  />
                </div>
              </li>
            );
          }
          return (
            <li
              key={q.id}
              id={`row-${q.id}`}
              className={`flex items-start gap-1 py-2 ${selected.has(q.id) ? "bg-omr-tint" : ""}`}
            >
              <label className="grid size-11 flex-none cursor-pointer place-items-center">
                <input
                  type="checkbox"
                  className="size-5 accent-ink"
                  aria-label={`${number} নম্বর প্রশ্ন বাছাই`}
                  checked={selected.has(q.id)}
                  onChange={() => toggle(q.id)}
                />
              </label>
              <div className="min-w-0 flex-1 py-2 sm:flex sm:items-start sm:gap-4">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/questions/${q.id}`}
                    className="flex gap-2 font-serif font-semibold leading-relaxed hover:text-omr"
                  >
                    <span className="flex-none font-sans text-omr">{number}.</span>
                    <span className="line-clamp-2 min-w-0">{q.text}</span>
                  </Link>
                  <p className="mt-0.5 text-sm text-muted">
                    {pathText(q)}, {q.category}
                    {q.type === "written" && ", লিখিত"}
                    {q.status !== "published" && (
                      <span className="ml-2 font-semibold text-wrong">{STATUS_LABEL[q.status]}</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-sm -ml-3 flex-none text-omr hover:bg-omr-tint sm:ml-0"
                  onClick={() => openEditor(q.id, true)}
                >
                  <Pencil className="size-4" aria-hidden />
                  সম্পাদনা
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {chosen.length > 0 && (
        <div className="sticky bottom-16 z-20 -mx-4 flex flex-wrap items-center gap-2 border-t border-ink bg-white px-4 py-3 sm:mx-0 md:bottom-0">
          <div className="mr-auto flex items-center gap-1 max-sm:w-full max-sm:justify-between">
            <p className="font-semibold">{bn(chosen.length)}টি বাছাই করেছেন</p>
            <button
              type="button"
              className="btn btn-sm text-muted hover:bg-omr-tint"
              onClick={() => setSelected(new Set())}
            >
              <X className="size-4" aria-hidden />
              তুলে নিন
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            className="btn btn-primary btn-sm"
            onClick={() => {
              setError("");
              attachDialog.current?.showModal();
            }}
          >
            <FolderInput className="size-4" aria-hidden />
            যুক্ত করুন
          </button>
          {unpublished && (
            <button
              type="button"
              disabled={busy}
              className="btn btn-line btn-sm"
              onClick={() => run({ action: "publish" }, (n) => `${bn(n)}টি প্রশ্ন প্রকাশিত হয়েছে।`)}
            >
              প্রকাশ করুন
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            className="btn btn-sm text-wrong hover:bg-wrong-tint"
            onClick={() => {
              setError("");
              deleteDialog.current?.showModal();
            }}
          >
            <Trash2 className="size-4" aria-hidden />
            মুছুন
          </button>
          {error && (
            <p role="alert" className="w-full text-sm font-medium text-wrong">
              {error}
            </p>
          )}
        </div>
      )}

      <dialog
        ref={attachDialog}
        aria-labelledby="attach-title"
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg p-6"
      >
        <h2 id="attach-title" className="text-xl">
          {bn(chosen.length)}টি প্রশ্ন কোথায় যুক্ত হবে?
        </h2>
        <p className="mb-5 mt-1 text-sm text-muted">যেটি বেছে নেবেন না, সেটি আগের মতোই থাকবে।</p>
        <div className="grid gap-4">
          {papers.length > 0 && (
            <PaperPicker
              papers={papers}
              {...paper}
              onChange={(next) => {
                setPaper(next);
                setError("");
              }}
            />
          )}
          <CategoryPicker
            value={place}
            onChange={(next) => {
              setPlace(next);
              setError("");
            }}
            taxonomy={taxonomy}
            allowNew
            stacked
            emptyLabel="বদলাবে না"
          />
          <label>
            <span className="label">
              পরীক্ষা <span className="font-normal text-muted">(ঐচ্ছিক)</span>
            </span>
            <select
              className="field"
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
            >
              <option value={0}>বদলাবে না</option>
              {taxonomy.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p role="alert" className="font-medium text-wrong">
              {error}
            </p>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            className="btn btn-line"
            onClick={() => attachDialog.current?.close()}
          >
            থাক
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || (!place.subjectId && !categoryId && !paper.paperId)}
            onClick={attach}
          >
            {busy ? "যুক্ত হচ্ছে…" : "যুক্ত করুন"}
          </button>
        </div>
      </dialog>

      <dialog
        ref={deleteDialog}
        aria-labelledby="bulk-delete-title"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-lg p-6"
      >
        <h2 id="bulk-delete-title" className="text-xl">
          {bn(chosen.length)}টি প্রশ্ন মুছবেন?
        </h2>
        <p className="mt-2 text-muted">প্রশ্নগুলো স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না।</p>
        {error && (
          <p role="alert" className="mt-3 font-medium text-wrong">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            className="btn btn-line"
            onClick={() => deleteDialog.current?.close()}
          >
            থাক
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => run({ action: "delete" }, (n) => `${bn(n)}টি প্রশ্ন মুছে ফেলা হয়েছে।`)}
          >
            {busy ? "মুছছে…" : "মুছে ফেলুন"}
          </button>
        </div>
      </dialog>
    </>
  );
}
