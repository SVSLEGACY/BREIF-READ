"use client";
import type { RiskLevel } from "@/lib/score";
import StatusIcon from "./StatusIcon";

export default function StickyStatusBar({
  clarityPct,
  riskLevel,
  readyToSend,
  savedLabel,
  threePane,
  onToggleThreePane,
}: {
  clarityPct: number;
  riskLevel: RiskLevel;
  readyToSend: boolean;
  savedLabel: string;
  threePane: boolean;
  onToggleThreePane: () => void;
}) {
  const r = 13;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, clarityPct)) / 100) * c;
  const riskKind = riskLevel === "Low" ? "ok" : riskLevel === "Medium" ? "warn" : "bad";
  const badgeClass = "tag border-zinc-300 bg-zinc-200/75 text-zinc-950 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 !px-2 !py-0.5";

  return (
    <div
      aria-label="Brief status bar"
      className="sticky top-0 z-30 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900 print:hidden"
    >
      <div className="flex items-center gap-2">
        <svg aria-hidden="true" viewBox="0 0 32 32" className="h-7 w-7 shrink-0 -rotate-90">
          <circle cx="16" cy="16" r={r} fill="none" strokeWidth="3.5" className="stroke-zinc-200 dark:stroke-zinc-700" />
          <circle
            cx="16"
            cy="16"
            r={r}
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            className="stroke-ink dark:stroke-ink-pale"
          />
        </svg>
        <span className="text-sm font-bold">{clarityPct}% clear</span>
      </div>

      <span className={badgeClass}>
        <StatusIcon kind={riskKind} />
        Scope-creep risk: {riskLevel}
      </span>

      <span
        className={badgeClass}
        title="Ready when all High-priority items are settled and clarity is at least 70%"
      >
        <StatusIcon kind={readyToSend ? "ok" : "warn"} />
        {readyToSend ? "Ready to send" : "Not ready to send"}
      </span>

      <span className="muted ml-auto hidden text-[11px] sm:inline" aria-live="polite">
        {savedLabel}
      </span>

      <button
        type="button"
        onClick={onToggleThreePane}
        aria-pressed={threePane}
        className="btn-ghost !hidden !px-2.5 !py-1 !text-xs xl:!inline-flex"
      >
        {threePane ? "One step at a time" : "Side by side"}
      </button>
    </div>
  );
}
