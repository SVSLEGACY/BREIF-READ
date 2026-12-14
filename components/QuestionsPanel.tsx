"use client";
import AutoTextarea from "./AutoTextarea";
import StatusIcon from "./StatusIcon";
import type { Question } from "@/lib/types";

/** Questions with tappable answers, plus a box to type the answer in your own words. */
export default function QuestionsPanel({
  questions, answers, typed, notes, labelFor, onPick, onType, onClear,
}: {
  questions: Question[];
  answers: Record<string, string>;
  typed: Record<string, string>;
  notes: Record<string, string>;
  labelFor: (q: Question) => "missing" | "unclear";
  onPick: (q: Question, option: string) => void;
  onType: (q: Question, value: string) => void;
  onClear: (q: Question) => void;
}) {
  if (!questions.length) return <p className="muted text-sm">Nothing left to decide. Nice.</p>;
  return (
    <ol className="space-y-2">
      {questions.map((q, idx) => {
        const label = labelFor(q);
        const ans = answers[q.id];
        const answered = !!ans && ans !== "Not sure";
        const isTyped = answered && !!notes[q.id];
        return (
          <li key={q.id} data-label={label} className={`rounded-lg border p-2 ${answered ? "border-green-600 dark:border-green-500" : "border-zinc-300 dark:border-zinc-700"}`}>
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <span className={`tag ${q.priority === "High" ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "tag-plain"}`}>{q.priority}</span>
              <span className={`tag tag-${label}`}><StatusIcon kind={label === "missing" ? "bad" : "warn"} />{label === "missing" ? "Missing" : "Unclear"}</span>
              {answered && <span className="tag tag-confirmed"><StatusIcon kind="ok" />Answered</span>}
              {answered && <button type="button" onClick={() => onClear(q)} className="ml-auto min-h-[44px] px-2 text-xs font-bold underline sm:min-h-0">Clear answer</button>}
            </div>
            <p className="mt-1.5 text-sm font-semibold leading-snug">{q.question}</p>
            {q.options && (
              <div className="mt-1.5 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap" role="group" aria-label={`Answers for question ${idx + 1}`}>
                {q.options.map((o) => {
                  const on = ans === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(q, o)}
                      className={`min-h-[44px] w-full rounded-full border px-3 py-1 text-left text-xs sm:min-h-0 sm:w-auto sm:px-2.5 sm:py-0.5 sm:text-center ${on ? "border-black bg-black font-bold text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-400 bg-[#f6f6f7] font-medium text-zinc-500 hover:border-zinc-500 hover:text-zinc-700 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-500 dark:hover:text-zinc-200"}`}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            )}
            {isTyped ? (
              <p className="mt-1.5 text-xs"><span className="font-bold">Your answer:</span> {ans} <span className="muted">(you typed &ldquo;{notes[q.id]}&rdquo;)</span></p>
            ) : answered && !(q.options ?? []).includes(ans) ? (
              <p className="mt-1.5 text-xs"><span className="font-bold">Your answer:</span> {ans} <span className="muted">(found in another answer you typed)</span></p>
            ) : (
              <AutoTextarea
                aria-label={`Type your own answer to question ${idx + 1}`}
                value={typed[q.id] ?? ""}
                onChange={(e) => onType(q, e.target.value)}
                maxLength={500}
                placeholder="Or type the answer in your own words. We will tidy it up."
                className="field mt-1.5"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
