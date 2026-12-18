"use client";
import { UI_STRINGS, type AppLang } from "@/lib/i18n";
import AutoTextarea from "./AutoTextarea";
import StatusIcon from "./StatusIcon";
import type { Question } from "@/lib/types";

/** Questions with tappable answers, plus a box to type the answer in your own words. */
export default function QuestionsPanel({
  questions, answers, typed, notes, labelFor, onPick, onType, onClear, lang = "en",
}: {
  questions: Question[];
  answers: Record<string, string>;
  typed: Record<string, string>;
  notes: Record<string, string>;
  labelFor: (q: Question) => "missing" | "unclear";
  onPick: (q: Question, option: string) => void;
  onType: (q: Question, value: string) => void;
  onClear: (q: Question) => void;
  lang?: AppLang;
}) {
  const s = UI_STRINGS[lang];
  if (!questions.length) return <p className="muted text-sm">{s.nothingLeft}</p>;
  return (
    <ol className="space-y-2">
      {questions.map((q, idx) => {
        const label = labelFor(q);
        const ans = answers[q.id];
        const answered = !!ans && ans !== "Not sure" && ans !== s.notSureLabel;
        const isTyped = answered && !!notes[q.id];
        return (
          <li key={q.id} data-label={label} className={`glass-sub p-2.5 ${answered ? "!border-green-600 dark:!border-green-500" : ""}`}>
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <span className={`tag ${q.priority === "High" ? "border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink" : "tag-plain"}`}>{q.priority}</span>
              <span className={`tag tag-${label}`}><StatusIcon kind={label === "missing" ? "bad" : "warn"} />{label === "missing" ? s.missingTag : s.unclearTag}</span>
              {answered && <span className="tag tag-confirmed"><StatusIcon kind="ok" />{s.answeredTag}</span>}
              {answered && <button type="button" onClick={() => onClear(q)} className="ml-auto inline-flex min-h-[44px] items-center px-2 text-xs font-bold underline sm:min-h-0">{s.clearAnswerBtn}</button>}
            </div>
            <p className="mt-1.5 break-words text-[15px] font-semibold leading-snug">{q.question}</p>
            {q.options && (
              <div className="mt-2 flex flex-col gap-1.5 sm:mt-1.5 sm:flex-row sm:flex-wrap" role="group" aria-label={`Answers for question ${idx + 1}`}>
                {q.options.map((o) => {
                  const on = ans === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(q, o)}
                      className={`min-h-[44px] w-full whitespace-normal break-words px-3.5 py-2 text-left text-[13px] leading-snug sm:min-h-0 sm:w-auto sm:px-3 sm:py-1 sm:text-center ${on ? "glass-chip-active" : "glass-chip"}`}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            )}
            {isTyped ? (
              <p className="mt-1.5 text-[13px]"><span className="font-bold">{s.yourAnswerLabel}</span> {ans} <span className="muted">(you typed &ldquo;{notes[q.id]}&rdquo;)</span></p>
            ) : answered && !(q.options ?? []).includes(ans) ? (
              <p className="mt-1.5 text-[13px]"><span className="font-bold">{s.yourAnswerLabel}</span> {ans} <span className="muted">(found in another answer you typed)</span></p>
            ) : (
              <AutoTextarea
                aria-label={`Type your own answer to question ${idx + 1}`}
                value={typed[q.id] ?? ""}
                onChange={(e) => onType(q, e.target.value)}
                maxLength={500}
                placeholder={s.typeOwnPlaceholder}
                className="field mt-1.5 min-h-[44px] sm:min-h-0"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
