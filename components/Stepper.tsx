"use client";

export type Step = 1 | 2 | 3 | 4;
const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "Paste" },
  { n: 2, label: "Review" },
  { n: 3, label: "Clarify" },
  { n: 4, label: "Draft" },
];

export default function Stepper({ step, unlocked, onGo }: { step: Step; unlocked: boolean; onGo: (s: Step) => void }) {
  return (
    <nav aria-label="Steps" className="mb-3 print:hidden">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {STEPS.map((s, i) => {
          const enabled = s.n === 1 || unlocked;
          const current = step === s.n;
          return (
            <li key={s.n} className="flex flex-1 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => enabled && onGo(s.n)}
                disabled={!enabled}
                aria-current={current ? "step" : undefined}
                className={`flex min-h-[44px] w-full items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-xs font-bold disabled:opacity-40 sm:min-h-0 sm:gap-2 sm:text-sm ${
                  current ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-400 dark:border-zinc-600"
                }`}
              >
                <span className="text-[11px]">{s.n}</span> {s.label}
              </button>
              {i < STEPS.length - 1 && <span aria-hidden className="muted hidden sm:inline">&rsaquo;</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
