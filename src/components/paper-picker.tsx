"use client";

import { useId } from "react";
import type { PaperChoice } from "@/lib/papers";

/** কোন প্রশ্নপত্রের কোন অংশে */
export function PaperPicker({
  papers,
  paperId,
  section,
  onChange,
}: {
  papers: PaperChoice[];
  paperId: number;
  section: string;
  onChange: (next: { paperId: number; section: string }) => void;
}) {
  const uid = useId();
  const paper = papers.find((p) => p.id === paperId);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block min-w-0">
        <span className="label">
          প্রশ্নপত্র <span className="font-normal text-muted">(ঐচ্ছিক)</span>
        </span>
        <select
          className="field"
          value={paperId}
          onChange={(e) => onChange({ paperId: Number(e.target.value), section: "" })}
        >
          <option value={0}>কোনো প্রশ্নপত্রে নয়</option>
          {papers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      {paper && (
        <label className="block min-w-0">
          <span className="label">প্রশ্নপত্রের অংশ</span>
          <input
            className="field"
            list={`${uid}-sections`}
            maxLength={60}
            placeholder="যেমন: বাংলা"
            value={section}
            onChange={(e) => onChange({ paperId, section: e.target.value })}
          />
          <datalist id={`${uid}-sections`}>
            {paper.sections.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
      )}
    </div>
  );
}
