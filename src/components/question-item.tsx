"use client";

import { Bookmark, Pencil, RotateCcw } from "lucide-react";
import { AiOpinion } from "@/components/ai-opinion";
import { KUBIJNANI_ENABLED } from "@/lib/feature-flags";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useEditor } from "@/components/editor-context";
import { QuestionForm } from "@/components/question-form";
import { api, errorText } from "@/lib/client";
import { GoogleSearchButton } from "@/components/google-search-button";
import { MathText } from "@/components/math-text";
import { DIFFICULTY_LABEL, LETTERS, STATUS_LABEL, bn, pathText } from "@/lib/format";
import type { QuestionView } from "@/lib/questions";

type Props = {
  question: QuestionView;
  /** তালিকায় প্রশ্নের ক্রমিক নম্বর */
  number?: number;
  saved: boolean;
  signedIn: boolean;
  editable?: boolean;
  /** বিস্তারিত পেজে নিজের পেজের লিংক থাকে না */
  detail?: boolean;
  /** নির্মাতার "উত্তর দেখান" মোড: সঠিক বিকল্পটি সবুজ দেখায় */
  revealCorrect?: boolean;
  heading?: "h1" | "h2" | "h3" | "h4";
};

export function QuestionItem({
  question: q,
  number,
  saved,
  signedIn,
  editable,
  detail,
  revealCorrect,
  heading: Heading = "h3",
}: Props) {
  const router = useRouter();
  const editor = useEditor();
  const root = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [isSaved, setIsSaved] = useState(saved);
  const [error, setError] = useState("");

  const open = picked !== null || revealed || revealCorrect === true;
  /** সঠিক উত্তর নেই এমন প্রশ্ন — কোনো দাগ সঠিক/ভুল দেখায় না, দাগালেই ব্যাখ্যা খোলে */
  const noAnswer = q.correctIndex === null;
  const correct = q.correctIndex ?? 0;
  // অনুচ্ছেদ বা তালিকাসহ লম্বা প্রশ্নে প্রথম লাইনটি শিরোনাম, বাকিটা সাধারণ লেখা
  const [lead, ...rest] = q.text.split("\n");
  // “৫০তম বিসিএস (প্রিলি), বাংলা: ২০২৬; সমন্বিত ৮ ব্যাংক: ২০২৬” সেমিকোলন ধরে ভাগ করা
  const appearances = q.source
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
  if (q.year && !q.source.includes(bn(q.year)) && !q.source.includes(String(q.year))) {
    appearances.push(bn(q.year));
  }

  const stateOf = (i: number) => {
    if (!open || noAnswer) return undefined;
    if (i === correct) return picked === i || revealCorrect ? "right" : "missed";
    return picked === i ? "wrong" : undefined;
  };

  async function toggleSave() {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/questions/${q.id}`)}`);
      return;
    }
    setError("");
    setIsSaved(!isSaved);
    try {
      await api(`/api/questions/${q.id}/bookmark`, isSaved ? "DELETE" : "PUT");
    } catch (e) {
      setIsSaved(isSaved);
      setError(errorText(e));
    }
  }

  /** ফর্মটি কার্ডের চেয়ে অনেক লম্বা; খোলা বা বন্ধের পর প্রশ্নটি যেন পর্দাতেই থাকে */
  function setEditor(open: boolean) {
    flushSync(() => setEditing(open));
    root.current?.scrollIntoView({ block: "nearest" });
  }

  if (editing && editor) {
    return (
      <div ref={root} className="rounded-md border border-omr-mark p-4 sm:p-6">
        <Heading className="mb-5 text-xl">
          {number ? `${bn(number)} নম্বর প্রশ্ন সম্পাদনা` : "প্রশ্ন সম্পাদনা"}
        </Heading>
        <QuestionForm
          question={q}
          taxonomy={editor.taxonomy}
          isAdmin={editor.isAdmin}
          onDone={(message) => {
            setEditor(false);
            if (!message) return;
            editor.notify(message);
            router.refresh();
          }}
        />
      </div>
    );
  }

  return (
    <article ref={root}>
      {q.status !== "published" && (
        <p className="mb-2">
          <span className="rounded bg-wrong-tint px-2 py-0.5 text-sm font-semibold text-wrong">
            {STATUS_LABEL[q.status]}
          </span>
        </p>
      )}
      <div className={`flex gap-2.5 leading-relaxed ${detail ? "text-2xl" : "text-lg"}`}>
        {number && <span className="flex-none font-semibold text-omr">{bn(number)}.</span>}
        <div className="min-w-0">
          <Heading className="whitespace-pre-line break-words font-serif font-semibold leading-relaxed">
            {detail ? (
              <MathText text={lead} tex={rest.length === 0 ? q.mathTex?.text : undefined} />
            ) : (
              <Link href={`/questions/${q.id}`} className="hover:text-omr">
                <MathText text={lead} tex={rest.length === 0 ? q.mathTex?.text : undefined} />
              </Link>
            )}
          </Heading>
          {rest.length > 0 && (
            <p className="whitespace-pre-line break-words font-serif text-base">
              <MathText text={rest.join("\n")} />
            </p>
          )}
          {appearances.length > 0 && (
            <p className="text-xs leading-relaxed text-muted">{appearances.join("; ")}</p>
          )}
        </div>
      </div>

      {q.type === "mcq" && (
        <ul className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-2">
          {q.options.map((option, i) => {
            const state = stateOf(i);
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={open}
                  onClick={() => setPicked(i)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left font-serif disabled:cursor-default ${
                    state === "right" || state === "missed"
                      ? "bg-correct-tint"
                      : state === "wrong"
                        ? "bg-wrong-tint"
                        : open
                          ? ""
                          : "hover:bg-omr-tint"
                  }`}
                >
                  <span className="bubble font-sans" data-state={state}>
                    {LETTERS[i]}
                  </span>
                  <MathText
                    text={option}
                    tex={q.mathTex?.options?.[i]}
                    className="min-w-0 break-words"
                  />
                  {state === "wrong" && (
                    <span className="ml-auto font-sans text-sm font-semibold text-wrong">ভুল</span>
                  )}
                  {(state === "right" || state === "missed") && (
                    <span className="ml-auto font-sans text-sm font-semibold text-correct">
                      সঠিক
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div aria-live="polite">
        {open && noAnswer && q.type === "mcq" && (
          <p className="mt-3 rounded-md bg-omr-tint px-4 py-2 text-sm font-medium">
            এই প্রশ্নের কোনো নিশ্চিত সঠিক উত্তর নেই — যেকোনো অপশন দাগালে ভুল বা বাদ গণ্য হবে না, নম্বরও কাটা যাবে না।
          </p>
        )}
        {open && (q.type === "written" || q.explanation) && (
          <div className="mt-3 rounded-md bg-omr-tint px-4 py-3">
            {q.type === "written" && (
              <p className="whitespace-pre-line break-words font-serif">{q.answer}</p>
            )}
            {q.explanation && (
              <p
                className={`whitespace-pre-line break-words ${q.type === "written" ? "mt-3 text-sm" : ""}`}
              >
                <strong className="font-semibold">ব্যাখ্যা: </strong>
                <MathText text={q.explanation} tex={q.mathTex?.explanation} />
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center">
        {open ? (
          <button
            type="button"
            className="btn btn-sm -ml-3 text-omr hover:bg-omr-tint"
            onClick={() => {
              setPicked(null);
              setRevealed(false);
            }}
          >
            <RotateCcw className="size-4" aria-hidden />
            {q.type === "mcq" ? "আবার চেষ্টা করুন" : "উত্তর লুকান"}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm -ml-3 text-omr hover:bg-omr-tint"
            onClick={() => setRevealed(true)}
          >
            উত্তর দেখুন
          </button>
        )}
        <button
          type="button"
          aria-pressed={isSaved}
          onClick={toggleSave}
          className="btn btn-sm text-omr hover:bg-omr-tint"
        >
          <Bookmark className="size-4" fill={isSaved ? "currentColor" : "none"} aria-hidden />
          {isSaved ? "সংরক্ষিত" : "সংরক্ষণ"}
        </button>
        <GoogleSearchButton
          text={q.text}
          options={q.options}
          source={q.source}
          className="btn btn-sm text-omr hover:bg-omr-tint"
        />
        {editable &&
          !detail &&
          (editor ? (
            <button
              type="button"
              onClick={() => setEditor(true)}
              className="btn btn-sm text-omr hover:bg-omr-tint"
            >
              <Pencil className="size-4" aria-hidden />
              সম্পাদনা
            </button>
          ) : (
            <Link
              href={`/questions/${q.id}/edit`}
              className="btn btn-sm text-omr hover:bg-omr-tint"
            >
              <Pencil className="size-4" aria-hidden />
              সম্পাদনা
            </Link>
          ))}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-wrong">
          {error}
        </p>
      )}

      <p className="mt-1 text-sm">
        <span className="font-medium">{pathText(q)}</span>
        <span className="ml-3 text-muted">
          {[q.category, DIFFICULTY_LABEL[q.difficulty]].join(", ")}
        </span>
      </p>
      {KUBIJNANI_ENABLED && <AiOpinion questionId={q.id} compact={!detail} />}
    </article>
  );
}
