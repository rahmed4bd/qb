"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { CategoryPicker } from "@/components/category-picker";
import { DeleteButton } from "@/components/delete-button";
import type { QuestionType } from "@/db/schema";
import {
  NO_CATEGORY,
  categoryPayload,
  categoryProblem,
  type CategoryValue,
} from "@/lib/category";
import { RequestError, api, errorText } from "@/lib/client";
import { DIFFICULTY_LABEL, LETTERS } from "@/lib/format";
import type { QuestionView } from "@/lib/questions";
import type { FormTaxonomy } from "@/lib/taxonomy";

export function QuestionForm({
  question,
  taxonomy,
  isAdmin,
  initialPlace = NO_CATEGORY,
  initialCategoryId,
  onDone,
}: {
  question?: QuestionView;
  taxonomy: FormTaxonomy;
  isAdmin: boolean;
  initialPlace?: CategoryValue;
  initialCategoryId?: number;
  /** তালিকার ভেতরে খোলা হলে: সেভ, মোছা বা বাতিলের পর ফর্ম বন্ধ করে */
  onDone?: (message?: string) => void;
}) {
  const router = useRouter();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<QuestionType>(question?.type ?? "mcq");
  const [correct, setCorrect] = useState<number | null>(question?.correctIndex ?? null);
  const [place, setPlace] = useState<CategoryValue>(
    question
      ? {
          ...NO_CATEGORY,
          subjectId: question.subjectId,
          topicId: question.topicId ?? 0,
          subTopicId: question.subTopicId ?? 0,
        }
      : initialPlace,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function showErrors(found: Record<string, string>) {
    setErrors(found);
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    });
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const again =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "again";
    const form = new FormData(e.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "");
    setMessage("");
    const unnamed = categoryProblem(place);
    if (Object.keys(unnamed).length > 0) {
      showErrors(unnamed);
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const result = await api<{ id: number }>(
        question ? `/api/questions/${question.id}` : "/api/questions",
        question ? "PATCH" : "POST",
        {
          type,
          text: get("text"),
          options: LETTERS.map((_, i) => get(`option${i}`)),
          correctIndex: correct,
          answer: get("answer"),
          explanation: get("explanation"),
          difficulty: get("difficulty"),
          source: get("source"),
          year: question?.year ?? "",
          categoryId: Number(get("categoryId")),
          ...categoryPayload(place, taxonomy),
        },
      );
      if (onDone) {
        onDone(
          isAdmin
            ? "প্রশ্নটি সেভ হয়েছে।"
            : "সেভ হয়েছে। অ্যাডমিন যাচাই করলে আবার সবার জন্য প্রকাশিত হবে।",
        );
        return;
      }
      if (again) {
        // ক্যাটাগরি ও পরীক্ষা রেখে শুধু প্রশ্নের ঘরগুলো খালি করা
        const el = formRef.current;
        const names = ["text", "answer", "explanation", "source"];
        for (const name of [...names, ...LETTERS.map((_, i) => `option${i}`)]) {
          const input = el?.elements.namedItem(name);
          if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
            input.value = "";
          }
        }
        setCorrect(null);
        setMessage("প্রশ্নটি সেভ হয়েছে। এবার পরেরটি লিখুন।");
        const first = el?.elements.namedItem("text");
        if (first instanceof HTMLTextAreaElement) first.focus();
        setBusy(false);
        router.refresh();
        return;
      }
      router.push(`/questions/${result.id}?saved=1`);
      router.refresh();
    } catch (error) {
      const fields = error instanceof RequestError ? error.fields : {};
      showErrors(Object.keys(fields).length > 0 ? fields : { form: errorText(error) });
      setBusy(false);
    }
  }

  function clear(...keys: string[]) {
    if (![...keys, "form"].some((key) => errors[key])) return;
    setErrors(
      Object.fromEntries(
        Object.entries(errors).filter(([key]) => key !== "form" && !keys.includes(key)),
      ),
    );
  }

  /** ঘর ঠিক করা শুরু করলেই সেটির ভুলের বার্তা সরে যায় */
  function clearOnChange(e: React.FormEvent<HTMLFormElement>) {
    const { name } = e.target as HTMLInputElement;
    clear(
      name.startsWith("option") ? "options" : name === `${uid}correct` ? "correctIndex" : name,
    );
  }

  const invalid = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${uid}-${name}-error` : undefined,
  });
  const problem = (name: string) =>
    errors[name] && (
      <p id={`${uid}-${name}-error`} className="mt-1 text-sm font-medium text-wrong">
        {errors[name]}
      </p>
    );
  const optional = <span className="font-normal text-muted">(ঐচ্ছিক)</span>;

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onChange={clearOnChange}
      noValidate
      className="grid gap-6"
    >
      <fieldset>
        <legend className="label">প্রশ্নের ধরন</legend>
        <div className="inline-flex rounded-md border border-omr-mark p-1">
          {(
            [
              ["mcq", "MCQ"],
              ["written", "লিখিত"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="cursor-pointer rounded px-5 py-1.5 font-semibold has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-omr"
            >
              <input
                type="radio"
                name={`${uid}type`}
                className="sr-only"
                checked={type === value}
                onChange={() => setType(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <CategoryPicker
        value={place}
        onChange={(next) => {
          setPlace(next);
          clear("subjectId", "topic", "subTopic");
        }}
        taxonomy={taxonomy}
        allowNew={isAdmin}
        required
        errors={errors}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`${uid}-categoryId`}>
            পরীক্ষা
          </label>
          <select
            id={`${uid}-categoryId`}
            name="categoryId"
            className="field"
            defaultValue={question?.categoryId ?? initialCategoryId ?? ""}
            {...invalid("categoryId")}
          >
            <option value="">বেছে নিন</option>
            {taxonomy.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {problem("categoryId")}
        </div>
        <div>
          <label className="label" htmlFor={`${uid}-difficulty`}>
            কঠিনতা
          </label>
          <select
            id={`${uid}-difficulty`}
            name="difficulty"
            className="field"
            defaultValue={question?.difficulty ?? "medium"}
          >
            {Object.entries(DIFFICULTY_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label" htmlFor={`${uid}-text`}>
          প্রশ্ন
        </label>
        <textarea
          id={`${uid}-text`}
          name="text"
          rows={3}
          className="field font-serif"
          defaultValue={question?.text}
          {...invalid("text")}
        />
        {problem("text")}
      </div>

      <div>
        <label className="label" htmlFor={`${uid}-source`}>
          যেসব পরীক্ষায় প্রশ্নটি এসেছে {optional}
        </label>
        <textarea
          id={`${uid}-source`}
          name="source"
          rows={2}
          className="field"
          placeholder="৫০তম বিসিএস (প্রিলি), বাংলা: ২০২৬; সমন্বিত ৮ ব্যাংক, অফিসার (সাধারণ): ২০২৬"
          aria-describedby={`${uid}-source-hint`}
          defaultValue={question?.source}
        />
        <p id={`${uid}-source-hint`} className="mt-1 text-sm text-muted">
          পরীক্ষার নাম, ইউনিট বা পদ আর সাল লিখুন। একাধিক হলে মাঝে সেমিকোলন (;) দিন।
        </p>
      </div>

      {type === "mcq" ? (
        <fieldset>
          <legend className="label">অপশন</legend>
          <p className="mb-3 text-sm text-muted">সঠিক উত্তরের বৃত্তটি ভরাট করুন।</p>
          <div className="grid gap-3">
            {LETTERS.map((letter, i) => (
              <div key={letter} className="flex items-center gap-2">
                <label className="grid size-11 flex-none cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-omr">
                  <input
                    type="radio"
                    name={`${uid}correct`}
                    className="sr-only"
                    checked={correct === i}
                    onChange={() => setCorrect(i)}
                    aria-label={`${letter} সঠিক উত্তর`}
                  />
                  <span className="bubble" data-state={correct === i ? "filled" : undefined}>
                    {letter}
                  </span>
                </label>
                <input
                  name={`option${i}`}
                  aria-label={`অপশন ${letter}`}
                  placeholder={i === 4 ? "পঞ্চম অপশন, না থাকলে খালি রাখুন" : undefined}
                  className="field font-serif"
                  defaultValue={question?.options[i]}
                  aria-invalid={errors.options && i < 4 ? true : undefined}
                />
              </div>
            ))}
          </div>
          {problem("options")}
          {problem("correctIndex")}
        </fieldset>
      ) : (
        <div>
          <label className="label" htmlFor={`${uid}-answer`}>
            উত্তর
          </label>
          <textarea
            id={`${uid}-answer`}
            name="answer"
            rows={6}
            className="field font-serif"
            defaultValue={question?.answer}
            {...invalid("answer")}
          />
          {problem("answer")}
        </div>
      )}

      <div>
        <label className="label" htmlFor={`${uid}-explanation`}>
          ব্যাখ্যা {optional}
        </label>
        <textarea
          id={`${uid}-explanation`}
          name="explanation"
          rows={3}
          className="field"
          defaultValue={question?.explanation}
        />
      </div>

      {!isAdmin && (
        <p className="rounded-md bg-omr-tint px-4 py-3 text-sm">
          সেভ করার পর অ্যাডমিন যাচাই করবেন, তারপর প্রশ্নটি সবার জন্য প্রকাশিত হবে।
        </p>
      )}

      <div role="status" aria-live="polite">
        {message && <p className="font-semibold text-correct">{message}</p>}
        {errors.form && <p className="font-semibold text-wrong">{errors.form}</p>}
        {Object.keys(errors).length > 0 && !errors.form && (
          <p className="font-semibold text-wrong">সেভ হয়নি। চিহ্নিত ঘরগুলো ঠিক করুন।</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" value="done" disabled={busy} className="btn btn-primary">
          {busy ? "সেভ হচ্ছে…" : "সেভ করুন"}
        </button>
        {!question && (
          <button type="submit" value="again" disabled={busy} className="btn btn-line">
            সেভ করে আরেকটি লিখুন
          </button>
        )}
        {onDone && (
          <button type="button" className="btn btn-line" onClick={() => onDone()}>
            বাতিল
          </button>
        )}
        {onDone && question && (
          <span className="ml-auto">
            <DeleteButton
              endpoint={`/api/questions/${question.id}`}
              title="প্রশ্নটি মুছবেন?"
              detail="প্রশ্নটি স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না।"
              onDeleted={() => onDone("প্রশ্নটি মুছে ফেলা হয়েছে।")}
            />
          </span>
        )}
      </div>
    </form>
  );
}
