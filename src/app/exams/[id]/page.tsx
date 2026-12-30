import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnswerSheet } from "@/components/answer-sheet";
import { MathText } from "@/components/math-text";
import { ExamRunner } from "@/components/exam-runner";
import { pageUser } from "@/lib/auth";
import { getExam } from "@/lib/exams";
import { LETTERS, bn, formatDate, formatScore } from "@/lib/format";

export const metadata: Metadata = { title: "পরীক্ষা" };

const msLeft = (deadline: Date) => Math.max(0, deadline.getTime() - Date.now());

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const user = await pageUser(`/exams/${id}`);
  const exam = await getExam(Number(id), user.id);
  if (!exam) notFound();

  if (!exam.submittedAt) {
    // সঠিক উত্তর ইচ্ছা করেই ব্রাউজারে পাঠানো হয় না
    return (
      <ExamRunner
        examId={exam.id}
        title={exam.title}
        items={exam.items.map(({ text, options, chosen, section, correctIndex }) => ({
          text,
          options,
          chosen,
          section,
          noAnswer: correctIndex === null,
        }))}
        remainingMs={msLeft(exam.deadline)}
        negativeMark={exam.negativeMark}
      />
    );
  }

  // সঠিক উত্তর নেই এমন প্রশ্ন নম্বর-গণনার বাইরে
  const gradable = exam.items.filter((i) => i.correctIndex !== null);
  const noAnswerCount = exam.items.length - gradable.length;
  const blank = gradable.length - exam.correct - exam.wrong;
  const parts = [...new Set(exam.items.flatMap((i) => i.section ?? []))].map((name) => {
    const items = exam.items.filter((i) => i.section === name && i.correctIndex !== null);
    return {
      name,
      total: items.length,
      correct: items.filter((i) => i.chosen === i.correctIndex).length,
      wrong: items.filter((i) => i.chosen !== null && i.chosen !== i.correctIndex).length,
    };
  });
  return (
    <div className="shell pt-8">
      <p className="text-muted">
        {exam.title}, {formatDate(exam.startedAt)}
      </p>
      <h1 className="mt-1 text-4xl font-bold">
        {bn(gradable.length)}-এর মধ্যে {formatScore(exam.score)} পেয়েছেন
      </h1>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-lg">
        <span className="font-semibold text-correct">সঠিক {bn(exam.correct)}</span>
        <span className="font-semibold text-wrong">ভুল {bn(exam.wrong)}</span>
        <span className="text-muted">বাদ {bn(blank)}</span>
        {exam.negativeMark > 0 && exam.wrong > 0 && (
          <span className="text-muted">কাটা গেছে {formatScore(exam.wrong * exam.negativeMark)}</span>
        )}
      </p>
      {noAnswerCount > 0 && (
        <p className="mt-1 text-sm text-muted">
          সঠিক উত্তর নেই এমন {bn(noAnswerCount)}টি প্রশ্ন নম্বর-গণনার বাইরে — দাগালেও ভুল/বাদ বা কাটা গণ্য হয় না।
        </p>
      )}
      {parts.length > 0 && (
        <ul className="mt-4 max-w-md divide-y divide-omr-line border-y border-omr-line">
          {parts.map((part) => (
            <li key={part.name} className="flex justify-between gap-4 py-2">
              <span className="font-medium">{part.name}</span>
              <span className="text-sm text-muted">
                {bn(part.total)}টির মধ্যে সঠিক {bn(part.correct)}, ভুল {bn(part.wrong)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link href="/exams" className="btn btn-primary mt-6">
        আরেকটি পরীক্ষা দিন
      </Link>

      <div className="mt-10 grid gap-10 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside aria-label="উত্তরপত্র">
          <div className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
            <AnswerSheet
              rows={exam.items.map((i) => ({
                options: i.options.length,
                chosen: i.chosen,
                correct: i.correctIndex,
              }))}
            />
          </div>
        </aside>
        <section>
          <h2 className="text-2xl">উত্তর ও ব্যাখ্যা</h2>
          <ol className="mt-4 divide-y divide-omr-line border-t border-omr-line">
            {exam.items.map((item, i) => {
              const noAnswer = item.correctIndex === null;
              const right = !noAnswer && item.chosen === item.correctIndex;
              return (
                <li key={i} id={`q${i + 1}`} className="scroll-mt-6 py-6">
                  {item.section && item.section !== exam.items[i - 1]?.section && (
                    <h3 className="mb-4 rounded-md bg-omr-tint px-4 py-2">{item.section}</h3>
                  )}
                  <p className="text-sm">
                    <span
                      className={`font-semibold ${
                        noAnswer
                          ? "text-muted"
                          : item.chosen === null
                            ? "text-muted"
                            : right
                              ? "text-correct"
                              : "text-wrong"
                      }`}
                    >
                      {noAnswer
                        ? "সঠিক উত্তর নেই"
                        : item.chosen === null
                          ? "উত্তর দেননি"
                          : right
                            ? "সঠিক"
                            : "ভুল"}
                    </span>
                    <span className="ml-3 text-muted">{item.subject}</span>
                  </p>
                  <h3 className="mt-1 flex gap-3 font-serif text-lg leading-relaxed">
                    <span className="flex-none font-sans text-omr">{bn(i + 1)}.</span>
                    <MathText
                    text={item.text}
                    tex={item.mathTex?.text}
                    className="min-w-0 whitespace-pre-line break-words"
                  />
                  </h3>
                  <ul className="mt-3 grid gap-1 sm:grid-cols-2 sm:gap-x-4">
                    {item.options.map((option, o) => {
                      const isCorrect = !noAnswer && o === item.correctIndex;
                      const isChosen = o === item.chosen;
                      return (
                        <li
                          key={o}
                          className={`flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5 ${
                            isCorrect
                              ? "bg-correct-tint"
                              : isChosen && !noAnswer
                                ? "bg-wrong-tint"
                                : ""
                          }`}
                        >
                          <span
                            className="bubble"
                            data-state={
                              isCorrect
                                ? isChosen
                                  ? "right"
                                  : "missed"
                                : isChosen
                                  ? noAnswer
                                    ? "filled"
                                    : "wrong"
                                  : undefined
                            }
                          >
                            {LETTERS[o]}
                          </span>
                          <MathText
                            text={option}
                            tex={item.mathTex?.options?.[o]}
                            className="min-w-0 break-words font-serif"
                          />
                          {(isCorrect || (isChosen && !noAnswer)) && (
                            <span
                              className={`ml-auto flex-none text-sm font-semibold ${isCorrect ? "text-correct" : "text-wrong"}`}
                            >
                              {isCorrect ? "সঠিক উত্তর" : "আপনার উত্তর"}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {item.explanation && (
                    <p className="mt-3 whitespace-pre-line rounded-md bg-omr-tint px-4 py-3">
                      <strong className="font-semibold">ব্যাখ্যা: </strong>
                      <MathText text={item.explanation} tex={item.mathTex?.explanation} />
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
