import { LETTERS, bn } from "@/lib/format";

type Row = { options: number; chosen: number | null; correct?: number | null };

/** OMR উত্তরপত্র। পরীক্ষার সময় দাগ দেখায়, ফলাফলে ঠিক-ভুল দেখায়। */
export function AnswerSheet({ rows, onJump }: { rows: Row[]; onJump?: () => void }) {
  const wide = Math.max(4, ...rows.map((r) => r.options));
  return (
    <div className="flex rounded-md border border-omr-mark bg-white">
      <div className="timing-marks mb-2 ml-2 mt-[1.25rem] w-2.5 flex-none" aria-hidden />
      <ol className="min-w-0 flex-1 px-2 py-2">
        {rows.map((row, i) => {
          const graded = row.correct !== undefined && row.correct !== null;
          const status = graded
            ? row.chosen === null
              ? "উত্তর দেননি"
              : row.chosen === row.correct
                ? "সঠিক"
                : "ভুল"
            : row.correct === null
              ? "সঠিক উত্তর নেই"
              : row.chosen === null
                ? "বাকি"
                : `${LETTERS[row.chosen]} দাগানো`;
          return (
            <li key={i} className={i % 2 === 0 ? "bg-omr-tint" : ""}>
              <a
                href={`#q${i + 1}`}
                onClick={onJump}
                aria-label={`প্রশ্ন ${bn(i + 1)}, ${status}`}
                className="flex min-h-[1.875rem] items-center gap-2 rounded px-2 hover:bg-omr-line"
              >
                <span className="w-7 flex-none text-sm font-semibold tabular-nums">
                  {bn(i + 1)}
                </span>
                <span className="flex flex-1 justify-between gap-1.5" aria-hidden>
                  {Array.from({ length: wide }, (_, o) => {
                    if (o >= row.options) return <span key={o} className="size-[1.375rem]" />;
                    let state: string | undefined;
                    if (graded) {
                      if (row.chosen === o) state = o === row.correct ? "right" : "wrong";
                      else if (o === row.correct) state = "missed";
                    } else if (row.chosen === o) state = "filled";
                    return (
                      <span key={o} className="bubble bubble-sm" data-state={state}>
                        {LETTERS[o]}
                      </span>
                    );
                  })}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
