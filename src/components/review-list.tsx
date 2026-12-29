"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { flushSync } from "react-dom";
import { ReviewButtons } from "@/components/admin-tools";
import { useEditor } from "@/components/editor-context";
import { QuestionForm } from "@/components/question-form";
import { LETTERS, bn, pathText } from "@/lib/format";
import type { QuestionView } from "@/lib/questions";

/** সদস্যদের জমা দেওয়া প্রশ্ন: উত্তরসহ দেখে প্রকাশ, সম্পাদনা বা ফেরত */
export function ReviewList({ rows, first }: { rows: QuestionView[]; first: number }) {
  const router = useRouter();
  const editor = useEditor();
  const [editingId, setEditingId] = useState(0);
  if (!editor) return null;

  function openEditor(id: number, open: boolean) {
    flushSync(() => setEditingId(open ? id : 0));
    document.getElementById(`row-${id}`)?.scrollIntoView({ block: "nearest" });
  }

  return (
    <ol start={first} className="divide-y divide-omr-line border-y border-omr-line">
      {rows.map((q, i) => (
        <li key={q.id} id={`row-${q.id}`} className="py-6">
          {q.id === editingId ? (
            <div className="rounded-md border border-omr-mark p-4 sm:p-6">
              <h3 className="mb-5 text-xl">{bn(first + i)} নম্বর প্রশ্ন সম্পাদনা</h3>
              <QuestionForm
                question={q}
                taxonomy={editor.taxonomy}
                isAdmin
                onDone={(message) => {
                  openEditor(q.id, false);
                  if (!message) return;
                  editor.notify(message);
                  router.refresh();
                }}
              />
            </div>
          ) : (
            <>
              <p className="text-sm text-muted">
                {q.author ?? "সাবেক সদস্য"}, {q.category}, {pathText(q)}
              </p>
              <h3 className="mt-1 flex gap-2.5 font-serif text-lg leading-relaxed">
                <span className="flex-none font-sans text-omr">{bn(first + i)}.</span>
                <span className="min-w-0 whitespace-pre-line break-words">{q.text}</span>
              </h3>
              {q.source && <p className="mt-1 text-xs text-muted">{q.source}</p>}
              {q.type === "mcq" ? (
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {q.options.map((option, j) => (
                    <li
                      key={j}
                      className={`flex items-center gap-3 rounded-md px-2 py-1.5 font-serif ${j === q.correctIndex ? "bg-correct-tint" : ""}`}
                    >
                      <span
                        className="bubble font-sans"
                        data-state={j === q.correctIndex ? "right" : undefined}
                      >
                        {LETTERS[j]}
                      </span>
                      <span className="min-w-0 break-words">{option}</span>
                      {j === q.correctIndex && (
                        <span className="ml-auto font-sans text-sm font-semibold text-correct">
                          সঠিক
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 whitespace-pre-line font-serif">{q.answer}</p>
              )}
              {q.explanation && (
                <p className="mt-2 whitespace-pre-line text-sm">
                  <strong>ব্যাখ্যা:</strong> {q.explanation}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <ReviewButtons id={q.id} status={q.status} />
                <button
                  type="button"
                  className="btn btn-sm text-omr hover:bg-omr-tint"
                  onClick={() => openEditor(q.id, true)}
                >
                  <Pencil className="size-4" aria-hidden />
                  সম্পাদনা
                </button>
              </div>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
