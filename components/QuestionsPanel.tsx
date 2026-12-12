"use client";
import type { Question } from "@/lib/types";

/** Questions with tappable answers, plus a box to type the answer in your own words. */
export default function QuestionsPanel({
  questions, answers, typed, notes, labelFor, onEdit, onPick, onType, onClear,
}: {
  questions: Question[];
  answers: Record<string, string>;
  typed: Record<string, string>;
  notes: Record<string, string>;
  labelFor: (q: Question) => "missing" | "unclear";
  onEdit: (idx: number, value: string) => void;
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
              <span className={`tag tag-${label}`}>{label === "missing" ? "Missing" : "Unclear"}</span>
              {answered && <span className="tag tag-confirmed">Answered</span>}
              {answered && <button onClick={() => onClear(q)} className="ml-auto text-xs font-bold underline">Clear answer</button>}
            </div>
            <textarea
              aria-label={`Question ${idx + 1}`}
              value={q.question}
              rows={Math.max(1, Math.ceil(q.question.length / 78))}
              onChange={(e) => onEdit(idx, e.target.value)}
              className="field resize-none"
            />
            {q.options && (
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label={`Answers for question ${idx + 1}`}>
                {q.options.map((o) => {
                  const on = ans === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(q, o)}
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${on ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-500 bg-white dark:border-zinc-500 dark:bg-zinc-900"}`}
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
              <textarea
                aria-label={`Type your own answer to question ${idx + 1}`}
                value={typed[q.id] ?? ""}
                onChange={(e) => onType(q, e.target.value)}
                rows={1}
                maxLength={500}
                placeholder="Or type the answer in your own words. We will tidy it up."
                className="field mt-1.5 resize-none"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
