"use client";

export type Step = 1 | 2 | 3;
const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "Paste" },
  { n: 2, label: "Review" },
  { n: 3, label: "Send" },
];

export default function Stepper({ step, unlocked, onGo }: { step: Step; unlocked: boolean; onGo: (s: Step) => void }) {
  return (
    <nav aria-label="Steps" className="mb-5 print:hidden">
      <ol className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const enabled = s.n === 1 || unlocked;
          const current = step === s.n;
          return (
            <li key={s.n} className="flex flex-1 items-center gap-2">
              <button
                onClick={() => enabled && onGo(s.n)}
                disabled={!enabled}
                aria-current={current ? "step" : undefined}
                className={`flex w-full items-center justify-center gap-2 rounded-lg border px-2 py-2 text-sm font-bold disabled:opacity-40 ${
                  current ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-400 dark:border-zinc-600"
                }`}
              >
                <span className="text-xs">{s.n}</span> {s.label}
              </button>
              {i < STEPS.length - 1 && <span aria-hidden className="muted">&rsaquo;</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
