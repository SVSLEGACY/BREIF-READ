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
  const badgeClass = "tag tag-plain !px-2 !py-0.5 !text-[11px] sm:!text-xs";

  return (
    <div
      aria-label="Brief status bar"
      className="glass-surface glass-overlay sticky top-1.5 z-30 mb-2 flex flex-wrap items-center gap-1.5 rounded-2xl px-2.5 py-1.5 sm:top-2 sm:gap-2 sm:px-3.5 print:hidden"
    >
      <div className="flex items-center gap-1.5 sm:gap-2">
        <svg aria-hidden="true" viewBox="0 0 32 32" className="h-6 w-6 shrink-0 -rotate-90 sm:h-7 sm:w-7">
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
        <span className="text-xs font-bold sm:text-sm">{clarityPct}% clear</span>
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
