"use client";
import { UI_STRINGS, type AppLang } from "@/lib/i18n";

export type Step = 1 | 2 | 3 | 4;

export default function Stepper({
  step, unlocked, onGo, lang = "en",
}: { step: Step; unlocked: boolean; onGo: (s: Step) => void; lang?: AppLang }) {
  const labels = UI_STRINGS[lang].steps;
  return (
    <nav aria-label="Steps" className="mb-2 print:hidden">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {([1, 2, 3, 4] as Step[]).map((n, i) => {
          const enabled = n === 1 || unlocked;
          const current = step === n;
          return (
            <li key={n} className="flex flex-1 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => enabled && onGo(n)}
                disabled={!enabled}
                aria-current={current ? "step" : undefined}
                className={`flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl border px-1.5 py-1.5 text-xs font-bold transition-all disabled:opacity-40 sm:min-h-0 sm:gap-2 sm:text-sm ${
                  current
                    ? "border-ink bg-ink text-white shadow-md dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
                    : "glass-surface text-zinc-800 hover:border-white/80 dark:text-zinc-100"
                }`}
              >
                <span className="text-[11px]">{n}</span> {labels[i]}
              </button>
              {i < 3 && <span aria-hidden className="muted hidden sm:inline">&rsaquo;</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
