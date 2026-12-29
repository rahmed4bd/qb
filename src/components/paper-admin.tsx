"use client";

import { ArrowDown, ArrowUp, Pencil, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RequestError, api, errorText } from "@/lib/client";
import { STATUS_LABEL, bn } from "@/lib/format";

type PaperValues = {
  id: number;
  bank: string;
  title: string;
  instructions: string;
  year: number | null;
  minutes: number;
  negativeMark: number;
  categoryId: number | null;
};

/** প্রশ্নপত্র তৈরি ও সম্পাদনা */
export function PaperForm({
  paper,
  banks,
  exams,
}: {
  paper?: PaperValues;
  banks: string[];
  exams: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setErrors({});
    setMessage("");
    try {
      const { id } = await api<{ id: number }>(
        paper ? `/api/admin/papers/${paper.id}` : "/api/admin/papers",
        paper ? "PATCH" : "POST",
        body,
      );
      if (!paper) {
        router.push(`/admin/banks/${id}`);
      } else {
        setMessage("সেভ হয়েছে।");
        setBusy(false);
      }
      router.refresh();
    } catch (err) {
      const fields = err instanceof RequestError ? err.fields : {};
      setErrors(Object.keys(fields).length > 0 ? fields : { form: errorText(err) });
      setBusy(false);
    }
  }

  const field = (
    name: string,
    label: string,
    value: string | number,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <input
        name={name}
        defaultValue={value}
        className="field"
        aria-invalid={errors[name] ? true : undefined}
        {...extra}
      />
      {errors[name] && (
        <span className="mt-1 block text-sm font-medium text-wrong">{errors[name]}</span>
      )}
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {field("bank", "প্রশ্নব্যাংকের নাম", paper?.bank ?? "", {
        list: "bank-names",
        placeholder: "যেমন: ঢাবি ‘খ’ প্রশ্নব্যাংক",
      })}
      <datalist id="bank-names">
        {banks.map((bank) => (
          <option key={bank} value={bank} />
        ))}
      </datalist>
      {field("title", "প্রশ্নপত্রের নাম", paper?.title ?? "", {
        placeholder: "যেমন: ঢাবি ‘খ’ ইউনিট ভর্তি পরীক্ষা ২০২৩-২৪",
      })}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className="label">পরীক্ষার ধরন</span>
          <select
            name="categoryId"
            className="field"
            defaultValue={paper?.categoryId ?? ""}
            aria-invalid={errors.categoryId ? true : undefined}
          >
            <option value="">বেছে নিন</option>
            {exams.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {errors.categoryId && (
            <span className="mt-1 block text-sm font-medium text-wrong">{errors.categoryId}</span>
          )}
        </label>
        {field("year", "সাল (সাজানোর জন্য)", paper?.year ?? "", { inputMode: "numeric" })}
        {field("minutes", "MCQ-র সময় (মিনিট)", paper?.minutes ?? 45, { inputMode: "numeric" })}
        {field("negativeMark", "ভুল উত্তরে কাটা যাবে", paper?.negativeMark ?? 0.25, {
          inputMode: "decimal",
        })}
      </div>
      <label className="block">
        <span className="label">নির্দেশনা</span>
        <textarea
          name="instructions"
          rows={3}
          className="field"
          defaultValue={paper?.instructions}
        />
      </label>
      <div aria-live="polite">
        {message && <p className="font-semibold text-correct">{message}</p>}
        {errors.form && <p className="font-semibold text-wrong">{errors.form}</p>}
      </div>
      <button type="submit" disabled={busy} className="btn btn-primary justify-self-start">
        {busy ? "সেভ হচ্ছে…" : paper ? "সেভ করুন" : "প্রশ্নপত্র তৈরি করুন"}
      </button>
    </form>
  );
}

type Item = { id: number; text: string; status: "published" | "pending" | "rejected" };

/** প্রশ্নপত্রের ভেতরের প্রশ্ন: ক্রম বদল, সরানো ও সম্পাদনা */
export function PaperItems({
  paperId,
  sections,
}: {
  paperId: number;
  sections: { name: string; items: Item[] }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(questionId: number, action: "up" | "down" | "remove") {
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/papers/${paperId}/questions`, "PATCH", { questionId, action });
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }

  const button = "grid size-10 flex-none place-items-center rounded-md hover:bg-omr-tint disabled:opacity-30";
  return (
    <div className="grid gap-8">
      {error && (
        <p role="alert" className="font-medium text-wrong">
          {error}
        </p>
      )}
      {sections.map((section) => (
        <section key={section.name}>
          <h3 className="rounded-md bg-omr-tint px-3 py-2">
            {section.name || "অংশের নাম নেই"}{" "}
            <span className="text-sm font-normal text-muted">{bn(section.items.length)}টি</span>
          </h3>
          <ol className="divide-y divide-omr-line border-b border-omr-line">
            {section.items.map((item, i) => (
              <li key={item.id} className="py-2 sm:flex sm:items-center sm:gap-3">
                <p className="flex min-w-0 flex-1 gap-2 py-1 font-serif">
                  <span className="flex-none font-sans font-semibold text-omr">{bn(i + 1)}.</span>
                  <span className="line-clamp-2 min-w-0">
                    {item.text}
                    {item.status !== "published" && (
                      <span className="ml-2 font-sans text-sm font-semibold text-wrong">
                        {STATUS_LABEL[item.status]}
                      </span>
                    )}
                  </span>
                </p>
                <span className="flex justify-end">
                  <button
                    type="button"
                    className={button}
                    disabled={busy || i === 0}
                    aria-label={`${bn(i + 1)} নম্বর ওপরে নিন`}
                    onClick={() => run(item.id, "up")}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={button}
                    disabled={busy || i === section.items.length - 1}
                    aria-label={`${bn(i + 1)} নম্বর নিচে নিন`}
                    onClick={() => run(item.id, "down")}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </button>
                  <Link
                    href={`/questions/${item.id}/edit`}
                    className={`${button} text-omr`}
                    aria-label={`${bn(i + 1)} নম্বর সম্পাদনা`}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Link>
                  <button
                    type="button"
                    className={`${button} text-wrong`}
                    disabled={busy}
                    aria-label={`${bn(i + 1)} নম্বর প্রশ্নপত্র থেকে সরান`}
                    title="প্রশ্নপত্র থেকে সরান"
                    onClick={() => run(item.id, "remove")}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
