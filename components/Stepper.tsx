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
            <li key={n} className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => enabled && onGo(n)}
                disabled={!enabled}
                aria-current={current ? "step" : undefined}
                className={`flex min-h-[48px] w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 text-center text-[11px] font-bold leading-tight transition-all disabled:opacity-40 sm:min-h-0 sm:flex-row sm:gap-2 sm:px-2 sm:text-sm ${
                  current
                    ? "border-ink bg-ink text-white shadow-md dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
                    : "glass-surface text-zinc-800 hover:border-white/80 dark:text-zinc-100"
                }`}
              >
                <span className="text-[10px] opacity-80 sm:text-[11px]">{n}</span>{" "}
                <span className="max-w-full break-words">{labels[i]}</span>
              </button>
              {i < 3 && <span aria-hidden className="muted hidden sm:inline">&rsaquo;</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
