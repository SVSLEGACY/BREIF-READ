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
  const riskClass = riskLevel === "Low" ? "tag-confirmed" : riskLevel === "Medium" ? "tag-unclear" : "tag-missing";

  return (
    <div
      aria-label="Brief status bar"
      className="sticky top-0 z-30 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-300 bg-[#fafafb]/95 px-3 py-1.5 shadow-sm backdrop-blur-[2px] dark:border-zinc-700 dark:bg-zinc-900/95 print:hidden"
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
            className={readyToSend ? "stroke-green-600 dark:stroke-green-400" : "stroke-zinc-900 dark:stroke-zinc-100"}
          />
        </svg>
        <span className="text-xs font-extrabold sm:text-sm">Clarity: {clarityPct}%</span>
      </div>

      <span className={`tag ${riskClass} !px-2 !py-0.5`}>
        <StatusIcon kind={riskKind} />
        Scope risk: {riskLevel}
      </span>

      <span
        className={`tag ${readyToSend ? "tag-confirmed" : "tag-unclear"} !px-2 !py-0.5`}
        title="Ready when all High-priority items are settled and clarity is at least 70%"
      >
        <StatusIcon kind={readyToSend ? "ok" : "warn"} />
        {readyToSend ? "Ready to send" : "Not ready yet"}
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
        {threePane ? "4-step view" : "3-pane view"}
      </button>
    </div>
  );
}
