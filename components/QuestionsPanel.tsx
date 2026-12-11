"use client";
import type { Question } from "@/lib/types";

export default function QuestionsPanel({
  questions, answers, onEdit, onPick,
}: {
  questions: Question[];
  answers: Record<string, string>;
  onEdit: (idx: number, value: string) => void;
  onPick: (q: Question, option: string) => void;
}) {
  return (
    <ol className="space-y-3">
      {questions.map((q, idx) => (
        <li key={q.id} className="flex gap-2">
          <span className={`mt-1 h-fit shrink-0 rounded px-1.5 text-[11px] font-bold ${q.priority === "High" ? "bg-black text-white" : "border border-gray-500"}`}>{q.priority}</span>
          <div className="min-w-0 flex-1">
            <textarea
              aria-label={`Question ${idx + 1}`}
              value={q.question}
              rows={Math.max(1, Math.ceil(q.question.length / 55))}
              onChange={(e) => onEdit(idx, e.target.value)}
              className="w-full resize-none rounded border border-gray-300 p-1.5 text-sm"
            />
            {q.options && (
              <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={`Answers for question ${idx + 1}`}>
                {q.options.map((o) => {
                  const on = answers[q.id] === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(q, o)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-bold print:border-0 ${on ? "border-black bg-black text-white" : "border-gray-500 bg-white"}`}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
