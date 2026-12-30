"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnswerSheet } from "@/components/answer-sheet";
import { MathText } from "@/components/math-text";
import { RequestError, api, errorText } from "@/lib/client";
import { LETTERS, bn } from "@/lib/format";
import type { MathTex } from "@/db/schema";

type Item = {
  text: string;
  options: string[];
  chosen: number | null;
  section?: string;
  mathTex?: MathTex | null;
  /** সঠিক উত্তর নেই এমন প্রশ্ন — যেকোনো দাগানোয় ব্যাখ্যা খুলে যায়, নম্বর-গণনায় আসে না */
  noAnswer?: boolean;
};

export function ExamRunner({
  examId,
  title,
  items,
  remainingMs,
  negativeMark,
}: {
  examId: number;
  title: string;
  items: Item[];
  remainingMs: number;
  negativeMark: number;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<(number | null)[]>(items.map((i) => i.chosen));
  const [left, setLeft] = useState(Math.ceil(remainingMs / 1000));
  const [busy, setBusy] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [error, setError] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [revealed, setRevealed] = useState<Record<number, string>>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef(answers);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const submitting = useRef(false);

  const answered = answers.filter((a) => a !== null).length;
  const blank = items.length - answered;

  const save = useCallback(() => {
    // একটির পর একটি পাঠানো হয়, যাতে পুরোনো উত্তর নতুনটির ওপর না বসে
    queue.current = queue.current.then(async () => {
      if (submitting.current) return;
      try {
        await api(`/api/exams/${examId}`, "PATCH", { answers: latest.current });
        setUnsaved(false);
      } catch {
        setUnsaved(true);
      }
    });
  }, [examId]);

  const submit = useCallback(async () => {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    await queue.current;
    try {
      await api(`/api/exams/${examId}`, "PATCH", { answers: latest.current, submit: true });
      dialog.current?.close();
      window.scrollTo(0, 0);
      router.refresh();
    } catch (e) {
      submitting.current = false;
      setBusy(false);
      setError(
        e instanceof RequestError && e.status === 0
          ? "ইন্টারনেট নেই, খাতা জমা হয়নি। সংযোগ ফিরলে আবার জমা দিন।"
          : errorText(e),
      );
    }
  }, [examId, router]);

  useEffect(() => {
    // সার্ভারের দেওয়া বাকি সময় ব্যবহার করি, ফোনের ঘড়ি ভুল থাকলেও সমস্যা হয় না
    const end = performance.now() + remainingMs;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(timer);
        void submit();
      }
    }, 500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- টাইমার একবারই শুরু হবে
  }, []);

  useEffect(() => {
    window.addEventListener("online", save);
    return () => window.removeEventListener("online", save);
  }, [save]);

  function choose(index: number, value: number | null) {
    const next = answers.map((a, i) => (i === index ? value : a));
    latest.current = next;
    setAnswers(next);
    save();
    // সঠিক উত্তর নেই এমন প্রশ্নে দাগালেই ব্যাখ্যা খুলে যায় (সার্ভার নিল-উত্তর যাচাই করে দেয়)
    if (value !== null && items[index]?.noAnswer && revealed[index] === undefined) {
      api(`/api/exams/${examId}/reveal`, "POST", { index })
        .then((r) => {
          const explanation = (r as { explanation?: string })?.explanation ?? "";
          setRevealed((p) => ({ ...p, [index]: explanation }));
        })
        .catch(() => {});
    }
  }

  const clock = `${bn(String(Math.floor(left / 60)).padStart(2, "0"))}:${bn(String(left % 60).padStart(2, "0"))}`;
  const sheet = (
    <AnswerSheet
      rows={answers.map((chosen, i) => ({ chosen, options: items[i].options.length }))}
      onJump={() => setSheetOpen(false)}
    />
  );

  return (
    <>
      <div className="sticky top-0 z-20 border-b border-omr-line bg-white">
        <div className="shell flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 py-2">
          <p
            role="timer"
            className={`text-2xl font-bold tabular-nums ${left <= 60 ? "text-wrong" : ""}`}
          >
            <span className="sr-only">বাকি সময় </span>
            {clock}
          </p>
          <button
            type="button"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(!sheetOpen)}
            className="btn btn-line btn-sm lg:hidden"
          >
            উত্তরপত্র {bn(answered)}/{bn(items.length)}
          </button>
          <p className="text-sm text-muted max-lg:hidden">
            {bn(items.length)}টির মধ্যে {bn(answered)}টির উত্তর দিয়েছেন
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => dialog.current?.showModal()}
            className="btn btn-primary btn-sm ml-auto"
          >
            {busy ? "জমা হচ্ছে…" : "খাতা জমা দিন"}
          </button>
          {(unsaved || error) && (
            <p role="alert" className="w-full text-sm font-medium text-wrong">
              {error || "শেষ উত্তরটি সেভ হয়নি। ইন্টারনেট ফিরলে নিজে থেকেই সেভ হবে।"}
            </p>
          )}
        </div>
        {sheetOpen && (
          <div className="max-h-[60dvh] overflow-y-auto border-t border-omr-line lg:hidden">
            <div className="shell py-3">{sheet}</div>
          </div>
        )}
      </div>

      <div className="shell grid gap-10 pt-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div>
          <h1 className="text-2xl">{title}</h1>
          <p className="mt-1 text-muted">
            প্রতি প্রশ্নে ১ নম্বর।{" "}
            {negativeMark ? `ভুল উত্তরে ${bn(negativeMark)} কাটা যাবে।` : "ভুল উত্তরে নম্বর কাটা যাবে না।"}
          </p>
          <ol className="mt-6 divide-y divide-omr-line border-t border-omr-line">
            {items.map((item, i) => (
              <li key={i} id={`q${i + 1}`} className="py-6">
                {item.section && item.section !== items[i - 1]?.section && (
                  <h2 className="mb-5 rounded-md bg-omr-tint px-4 py-2 text-lg">{item.section}</h2>
                )}
                <fieldset>
                  <legend className="flex gap-3 font-serif text-lg font-semibold leading-relaxed">
                    <span className="flex-none font-sans text-omr">{bn(i + 1)}.</span>
                    <MathText
                      text={item.text}
                      tex={item.mathTex?.text}
                      className="min-w-0 whitespace-pre-line break-words"
                    />
                  </legend>
                  <div className="mt-3 grid gap-1 sm:grid-cols-2 sm:gap-x-4">
                    {item.options.map((option, o) => (
                      <label
                        key={o}
                        className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-omr-tint has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-omr"
                      >
                        <input
                          type="radio"
                          name={`q${i}`}
                          className="sr-only"
                          checked={answers[i] === o}
                          disabled={busy}
                          onChange={() => choose(i, o)}
                        />
                        <span
                          className="bubble"
                          data-state={answers[i] === o ? "filled" : undefined}
                          aria-hidden
                        >
                          {LETTERS[o]}
                        </span>
                        <MathText
                          text={option}
                          tex={item.mathTex?.options?.[o]}
                          className="min-w-0 break-words font-serif"
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
                {item.noAnswer && (
                  <div className="mt-2 rounded-md bg-omr-tint px-3 py-2 text-sm">
                    এই প্রশ্নের কোনো নিশ্চিত সঠিক উত্তর নেই — যেকোনো অপশন দাগালে ভুল বা বাদ গণ্য হবে না, নম্বরও কাটা যাবে না।
                    {revealed[i] !== undefined && (
                      <span className="mt-1 block whitespace-pre-line">
                        <strong className="font-semibold">ব্যাখ্যা: </strong>
                        <MathText text={revealed[i]} />
                      </span>
                    )}
                  </div>
                )}
                {answers[i] !== null && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => choose(i, null)}
                    className="btn btn-sm mt-1 -ml-1 text-omr hover:bg-omr-tint"
                  >
                    দাগ মুছুন
                  </button>
                )}
              </li>
            ))}
          </ol>
        </div>
        <aside aria-label="উত্তরপত্র" className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto">{sheet}</div>
        </aside>
      </div>

      <dialog
        ref={dialog}
        aria-label="খাতা জমা"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-lg p-6"
      >
        <h2 className="text-xl">খাতা জমা দেবেন?</h2>
        <p className="mt-2 text-muted">
          {blank > 0
            ? `এখনো ${bn(blank)}টি প্রশ্নের উত্তর দেননি। জমা দেওয়ার পর আর বদলানো যাবে না।`
            : "সব প্রশ্নের উত্তর দিয়েছেন। জমা দেওয়ার পর আর বদলানো যাবে না।"}
        </p>
        {error && <p className="mt-3 font-medium text-wrong">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn btn-line" onClick={() => dialog.current?.close()}>
            ফিরে যান
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={submit}>
            {busy ? "জমা হচ্ছে…" : "জমা দিন"}
          </button>
        </div>
      </dialog>
    </>
  );
}
