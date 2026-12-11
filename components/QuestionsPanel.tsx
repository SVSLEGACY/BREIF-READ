"use client";
import type { Question } from "@/lib/types";

/** Everything still to decide: Missing and vague points, as questions with tappable answers. */
export default function QuestionsPanel({
  questions, answers, labelFor, onEdit, onPick,
}: {
  questions: Question[];
  answers: Record<string, string>;
  labelFor: (q: Question) => "missing" | "unclear";
  onEdit: (idx: number, value: string) => void;
  onPick: (q: Question, option: string) => void;
}) {
  if (!questions.length) return <p className="muted text-sm">Nothing left to decide. Nice.</p>;
  return (
    <ol className="space-y-3">
      {questions.map((q, idx) => {
        const label = labelFor(q);
        const answered = !!answers[q.id] && answers[q.id] !== "Not sure";
        return (
          <li key={q.id} data-label={label} className={`rounded-lg border p-2.5 ${answered ? "border-green-600 dark:border-green-500" : "border-zinc-300 dark:border-zinc-700"}`}>
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <span className={`tag ${q.priority === "High" ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "tag-plain"}`}>{q.priority}</span>
              <span className={`tag tag-${label}`}>{label === "missing" ? "Missing" : "Unclear"}</span>
              {answered && <span className="tag tag-confirmed">Answered</span>}
            </div>
            <textarea
              aria-label={`Question ${idx + 1}`}
              value={q.question}
              rows={Math.max(1, Math.ceil(q.question.length / 60))}
              onChange={(e) => onEdit(idx, e.target.value)}
              className="field resize-none"
            />
            {q.options && (
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label={`Answers for question ${idx + 1}`}>
                {q.options.map((o) => {
                  const on = answers[q.id] === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(q, o)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-bold ${on ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-500 bg-white dark:border-zinc-500 dark:bg-zinc-900"}`}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
