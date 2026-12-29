"use client";

import { Check, Download, FileUp, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CategoryPicker } from "@/components/category-picker";
import { DeleteButton } from "@/components/delete-button";
import { PaperPicker } from "@/components/paper-picker";
import {
  NO_CATEGORY,
  categoryPayload,
  categoryProblem,
  type CategoryValue,
} from "@/lib/category";
import { RequestError, api, errorText } from "@/lib/client";
import { LETTERS, bn, formatDate } from "@/lib/format";
import type { ImportResult } from "@/lib/importer";
import type { PaperChoice } from "@/lib/papers";
import type { FormTaxonomy } from "@/lib/taxonomy";

type Target = { place: CategoryValue; categoryId: number; paperId: number; section: string };
const NO_TARGET: Target = { place: NO_CATEGORY, categoryId: 0, paperId: 0, section: "" };

function TargetFields({
  value,
  onChange,
  taxonomy,
  papers = [],
}: {
  value: Target;
  onChange: (value: Target) => void;
  taxonomy: FormTaxonomy;
  papers?: PaperChoice[];
}) {
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-1 font-semibold">কোথায় যুক্ত হবে</legend>
      <p className="text-sm text-muted">
        লেখার ভেতরে ক্যাটাগরি বা পরীক্ষার নাম থাকলে সেটিই ধরা হবে। না থাকলে এখানে যা বাছবেন তা বসবে।
      </p>
      {papers.length > 0 && (
        <PaperPicker
          papers={papers}
          paperId={value.paperId}
          section={value.section}
          onChange={({ paperId, section }) => {
            const exam = papers.find((p) => p.id === paperId)?.categoryId;
            onChange({ ...value, paperId, section, categoryId: value.categoryId || (exam ?? 0) });
          }}
        />
      )}
      <CategoryPicker
        value={value.place}
        onChange={(place) => onChange({ ...value, place })}
        taxonomy={taxonomy}
        allowNew
        emptyLabel="লেখা থেকে নিন"
      />
      <label className="sm:w-1/2 sm:pr-2">
        <span className="label">পরীক্ষা</span>
        <select
          className="field"
          value={value.categoryId}
          onChange={(e) => onChange({ ...value, categoryId: Number(e.target.value) })}
        >
          <option value={0}>লেখা থেকে নিন</option>
          {taxonomy.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}

/** যোগ করার আগে প্রতিটি প্রশ্ন কীভাবে পড়া হয়েছে তা দেখানো */
function Preview({ result, done }: { result: ImportResult; done: boolean }) {
  if (done) {
    return (
      <p className="rounded-md bg-correct-tint px-4 py-3 font-semibold text-correct">
        {bn(result.imported)}টি প্রশ্ন প্রশ্নব্যাংকে যুক্ত হয়েছে।
        {result.linked > 0 && ` আগে থেকে থাকা ${bn(result.linked)}টি প্রশ্ন প্রশ্নপত্রে যুক্ত হয়েছে।`}
        {result.skipped > 0 && ` ${bn(result.skipped)}টি বাদ পড়েছে।`}
      </p>
    );
  }
  return (
    <div className="grid gap-5 rounded-md border border-omr-mark p-4 sm:p-5">
      <p className="text-lg font-semibold">
        {result.ready > 0
          ? `${bn(result.ready)}টি প্রশ্ন পাওয়া গেছে, এখনো যুক্ত হয়নি`
          : "যুক্ত করার মতো নতুন প্রশ্ন পাওয়া যায়নি"}
      </p>

      {result.problems.length > 0 && (
        <div>
          <h3 className="font-semibold text-wrong">যেগুলো বাদ পড়বে</h3>
          <ul className="mt-1 divide-y divide-omr-line text-sm">
            {result.problems.map((p, i) => (
              <li key={i} className="flex gap-3 py-1.5">
                <span className="w-20 flex-none font-semibold">লাইন {bn(p.row)}</span>
                <span className="min-w-0">{p.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.newTopics.length > 0 && (
        <div>
          <h3 className="font-semibold">নতুন সাব-ক্যাটাগরি বা টপিক তৈরি হবে</h3>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {result.newTopics.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      )}

      {result.preview.length > 0 && (
        <ol className="max-h-[28rem] divide-y divide-omr-line overflow-y-auto border-y border-omr-line">
          {result.preview.map((q, i) => (
            <li key={q.row} className="py-3 pr-2">
              <p className="flex gap-2 font-serif font-semibold">
                <span className="flex-none font-sans text-omr">{bn(i + 1)}.</span>
                <span className="min-w-0 whitespace-pre-line break-words">{q.text}</span>
              </p>
              {q.source && <p className="text-xs text-muted">{q.source}</p>}
              {q.options.length > 0 ? (
                <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-0.5 font-serif text-sm">
                  {q.options.map((option, j) => (
                    <li
                      key={j}
                      className={
                        j === q.correctIndex
                          ? "flex items-center gap-1 font-semibold text-correct"
                          : ""
                      }
                    >
                      ({LETTERS[j]}) {option}
                      {j === q.correctIndex && <Check className="size-4" aria-label="সঠিক উত্তর" />}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 line-clamp-3 whitespace-pre-line font-serif text-sm">{q.answer}</p>
              )}
              <p className="mt-1 text-xs text-muted">
                {q.path}, {q.category}
              </p>
            </li>
          ))}
        </ol>
      )}
      {result.ready > result.preview.length && (
        <p className="text-sm text-muted">
          এখানে প্রথম {bn(result.preview.length)}টি দেখানো হলো, যুক্ত হবে {bn(result.ready)}টিই।
        </p>
      )}
    </div>
  );
}

/** যাচাই ও যোগ, দুই ধাপের কাজ; পেস্ট আর Google লিংক দুটোতেই লাগে */
function useImport(endpoint: string) {
  const router = useRouter();
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function run(body: object, target: Target, taxonomy: FormTaxonomy, commit: boolean) {
    setError(Object.values(categoryProblem(target.place))[0] ?? "");
    if (Object.keys(categoryProblem(target.place)).length > 0) return false;
    setBusy(true);
    try {
      const next = await api<ImportResult>(endpoint, "POST", {
        ...body,
        ...categoryPayload(target.place, taxonomy),
        categoryId: target.categoryId,
        paperId: target.paperId,
        section: target.section,
        commit,
      });
      setResult(next);
      setDone(commit);
      if (commit) router.refresh();
      return true;
    } catch (e) {
      const fields = e instanceof RequestError ? Object.values(e.fields) : [];
      setError(fields.join(" ") || errorText(e));
      if (!commit) setResult(null);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const reset = () => {
    setResult(null);
    setError("");
    setDone(false);
  };
  const ready = result && !done ? result.ready : 0;
  return { result, error, busy, ready, done, run, reset };
}

/** লিখে, পেস্ট করে বা ফাইল থেকে একসঙ্গে অনেক প্রশ্ন */
export function PasteImport({
  taxonomy,
  initial = NO_TARGET,
  papers,
}: {
  taxonomy: FormTaxonomy;
  initial?: Target;
  papers: PaperChoice[];
}) {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [target, setTarget] = useState<Target>(initial);
  const { result, error, busy, ready, done, run, reset } = useImport("/api/admin/import");

  function change(value: string, name = "") {
    setText(value);
    setFileName(name);
    reset();
  }

  return (
    <div className="grid gap-6">
      <TargetFields
        value={target}
        onChange={(next) => {
          setTarget(next);
          reset();
        }}
        taxonomy={taxonomy}
        papers={papers}
      />
      <div>
        <label className="label" htmlFor="paste-text">
          {fileName ? `ফাইল: ${fileName}` : "প্রশ্নগুলো লিখুন বা পেস্ট করুন"}
        </label>
        <textarea
          id="paste-text"
          rows={10}
          className="field font-serif"
          placeholder={
            "১। ‘সত্য > সইত্য’ কোন ধরনের ধ্বনি পরিবর্তন?\nক) সমীভবন  খ) বিষমীভবন  গ) সম্প্রকর্ষ  ঘ) অপিনিহিতি\nউত্তর: ঘ"
          }
          value={text}
          onChange={(e) => change(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="btn btn-line btn-sm cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-omr">
            <FileUp className="size-4" aria-hidden />
            ফাইল থেকে নিন (CSV, TXT)
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/plain"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) change(await file.text(), file.name);
              }}
            />
          </label>
          <a href="/api/admin/export?template" download className="link text-sm">
            Excel-এ লেখার নমুনা ফাইল
          </a>
        </div>
      </div>

      <div aria-live="polite" className="grid gap-4">
        {error && <p className="font-medium text-wrong">{error}</p>}
        {result && <Preview result={result} done={done} />}
      </div>

      <div className="flex flex-wrap gap-3">
        {ready > 0 && (
          <button
            type="button"
            disabled={busy}
            className="btn btn-primary"
            onClick={async () => {
              if (await run({ text }, target, taxonomy, true)) {
                setText("");
                setFileName("");
              }
            }}
          >
            {busy ? "যুক্ত হচ্ছে…" : `${bn(ready)}টি প্রশ্ন যুক্ত করুন`}
          </button>
        )}
        {ready > 0 ? (
          <button type="button" disabled={busy} className="btn btn-line" onClick={reset}>
            থাক
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || !text.trim()}
            className="btn btn-primary"
            onClick={() => run({ text }, target, taxonomy, false)}
          >
            {busy ? "পড়া হচ্ছে…" : "যাচাই করুন"}
          </button>
        )}
      </div>
    </div>
  );
}

/** নিজের Google Sheet বা Doc যুক্ত করে রাখা */
export function SourceConnector({ taxonomy }: { taxonomy: FormTaxonomy }) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [target, setTarget] = useState<Target>(NO_TARGET);
  const { result, error, busy, ready, done, run, reset } = useImport("/api/admin/links");

  return (
    <div className="grid gap-6">
      <div>
        <label className="label" htmlFor="source-url">
          Google Sheet বা Doc-এর লিংক
        </label>
        <input
          id="source-url"
          className="field"
          inputMode="url"
          placeholder="https://docs.google.com/document/d/…"
          aria-describedby="source-url-hint"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            reset();
          }}
        />
        <p id="source-url-hint" className="mt-1 text-sm text-muted">
          আগে ফাইলটির Share খুলে General access-এ ‘Anyone with the link’ বেছে নিন, নইলে পড়া যাবে না।
        </p>
      </div>
      <TargetFields
        value={target}
        onChange={(next) => {
          setTarget(next);
          reset();
        }}
        taxonomy={taxonomy}
      />
      <div aria-live="polite" className="grid gap-4">
        {result && <Preview result={result} done={done} />}
        {error && <p className="font-medium text-wrong">{error}</p>}
      </div>
      {ready > 0 && (
        <div>
          <label className="label" htmlFor="source-name">
            এই ফাইলের একটি নাম দিন
          </label>
          <input
            id="source-name"
            className="field"
            placeholder="যেমন: বাংলা ব্যাকরণ শিট"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {ready > 0 ? (
          <button
            type="button"
            disabled={busy}
            className="btn btn-primary"
            onClick={async () => {
              if (await run({ name, url }, target, taxonomy, true)) {
                setName("");
                setUrl("");
              }
            }}
          >
            {busy ? "যুক্ত হচ্ছে…" : `ফাইলটি যুক্ত করে ${bn(ready)}টি প্রশ্ন আনুন`}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || !url.trim()}
            className="btn btn-primary"
            onClick={() => run({ url }, target, taxonomy, false)}
          >
            {busy ? "পড়া হচ্ছে…" : "লিংকটি যাচাই করুন"}
          </button>
        )}
      </div>
    </div>
  );
}

const KIND_LABEL: Record<string, string> = { sheet: "Google Sheet", doc: "Google Doc" };

/** যুক্ত রাখা ফাইল; নতুন প্রশ্ন লেখার পর আবার আনা যায় */
export function SourceRow({
  source,
}: {
  source: {
    id: number;
    name: string;
    url: string;
    kind: string;
    lastSyncAt: Date | null;
    lastCount: number;
  };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [problems, setProblems] = useState<ImportResult["problems"]>([]);

  async function sync() {
    setBusy(true);
    setNote("");
    setProblems([]);
    try {
      const result = await api<ImportResult>(`/api/admin/links/${source.id}`, "POST");
      setNote(
        result.imported > 0
          ? `${bn(result.imported)}টি নতুন প্রশ্ন এসেছে।`
          : "ফাইলে নতুন কোনো প্রশ্ন নেই।",
      );
      // আগে আসা প্রশ্ন বাদ পড়াই স্বাভাবিক, তাই শুধু সত্যিকারের ভুলগুলো দেখানো
      setProblems(result.problems.filter((p) => !p.message.includes("আগেই আছে")));
      router.refresh();
    } catch (e) {
      setNote(errorText(e));
    }
    setBusy(false);
  }

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <a href={source.url} target="_blank" rel="noreferrer" className="link">
          {source.name}
        </a>
        <span className="text-sm text-muted">
          {KIND_LABEL[source.kind] ?? "Google Drive"}
          {source.lastSyncAt && `, শেষ আনা হয়েছে ${formatDate(source.lastSyncAt)}`}
        </span>
        <span className="ml-auto flex items-center gap-1">
          <button
            type="button"
            disabled={busy}
            className="btn btn-sm text-omr hover:bg-omr-tint"
            onClick={sync}
          >
            <RefreshCw className="size-4" aria-hidden />
            {busy ? "আনা হচ্ছে…" : "নতুন প্রশ্ন আনুন"}
          </button>
          <DeleteButton
            endpoint={`/api/admin/links/${source.id}`}
            title={`‘${source.name}’ সরিয়ে দেবেন?`}
            detail="আনা প্রশ্নগুলো প্রশ্নব্যাংকেই থাকবে, শুধু ফাইলের সঙ্গে সংযোগটি থাকবে না।"
            label="সরান"
          />
        </span>
      </div>
      <div aria-live="polite" className="text-sm">
        {note && <p className="mt-1 font-medium">{note}</p>}
        {problems.length > 0 && (
          <ul className="mt-1 text-wrong">
            {problems.map((p, i) => (
              <li key={i}>
                লাইন {bn(p.row)}: {p.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
