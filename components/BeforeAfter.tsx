"use client";
import CopyButton from "./CopyButton";
import type { FinalTone } from "@/lib/final";

const TONES: { id: FinalTone; label: string }[] = [
  { id: "standard", label: "Standard" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Formal Email" },
];

/** The client's original message next to the clear final message built from the brief. */
export default function BeforeAfter({
  before, after, tone, onToneChange,
}: {
  before: string;
  after: string;
  tone: FinalTone;
  onToneChange: (t: FinalTone) => void;
}) {
  return (
    <section className="card flex min-h-0 flex-col print:block" aria-label="Before and after">
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">Before and after</h2>
        <CopyButton label="Copy final message" getText={() => after} />
      </div>
      <div className="mb-2 flex shrink-0 flex-wrap items-center gap-1.5 print:hidden" role="group" aria-label="Final message format">
        {TONES.map((t) => {
          const active = tone === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToneChange(t.id)}
              className={`min-h-[44px] flex-1 rounded-full border px-2.5 py-0.5 text-[11px] sm:min-h-0 sm:flex-none ${active ? "border-black bg-black font-bold text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-400 bg-[#f6f6f7] font-medium text-zinc-500 hover:border-zinc-500 hover:text-zinc-700 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-500 dark:hover:text-zinc-200"}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div className="grid min-h-0 min-w-0 flex-1 gap-2.5 sm:grid-cols-2">
        <div className="min-w-0 rounded-lg border border-zinc-300 bg-zinc-50 p-2.5 dark:border-zinc-700 dark:bg-zinc-950 lg:overflow-y-auto print:overflow-visible" aria-label="Before">
          <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide">Before: the client&rsquo;s message</h3>
          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed [overflow-wrap:anywhere]">{before}</p>
        </div>
        <div className="min-w-0 rounded-lg border border-green-600 bg-green-50 p-2.5 dark:border-green-500 dark:bg-green-950 lg:overflow-y-auto print:overflow-visible" aria-label="After">
          <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide">After: the clear final message</h3>
          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed [overflow-wrap:anywhere]">{after}</p>
        </div>
      </div>
      <p className="muted mt-2 shrink-0 text-[11px]">Built only from what was stated or answered. Anything marked &ldquo;your answer&rdquo; came from you, not the original message.</p>
    </section>
  );
}
