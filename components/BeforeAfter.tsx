"use client";
import CopyButton from "./CopyButton";
import type { FinalTone } from "@/lib/final";
import { UI_STRINGS, type AppLang } from "@/lib/i18n";

const TONES: { id: FinalTone; label: string }[] = [
  { id: "standard", label: "Standard" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Formal Email" },
];

/** The client's original message next to the clear final message built from the brief. */
export default function BeforeAfter({
  before, after, tone, onToneChange, lang = "en",
}: {
  before: string;
  after: string;
  tone: FinalTone;
  onToneChange: (t: FinalTone) => void;
  lang?: AppLang;
}) {
  const s = UI_STRINGS[lang];
  return (
    <section className="card flex min-h-0 flex-col print:block" aria-label="Before and after">
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">{s.beforeAfterHeading}</h2>
        <CopyButton label={s.copyFinalBtn} getText={() => after} />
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
              className={`min-h-[44px] flex-1 whitespace-nowrap px-2 py-1 text-xs sm:min-h-0 sm:flex-none sm:px-3 ${active ? "glass-chip-active" : "glass-chip"}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div className="grid min-h-0 min-w-0 flex-1 gap-2.5 sm:grid-cols-2">
        <div className="glass-sub min-w-0 p-3 lg:overflow-y-auto print:overflow-visible" aria-label="Before">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">{s.beforeLabel}</h3>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">{before}</p>
        </div>
        <div className="glass-sub-emerald min-w-0 p-3 lg:overflow-y-auto print:overflow-visible" aria-label="After">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">{s.afterLabel}</h3>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">{after}</p>
        </div>
      </div>
      <p className="muted mt-2 shrink-0 text-xs">Built only from what was stated or answered. Anything marked &ldquo;your answer&rdquo; came from you, not the original message.</p>
    </section>
  );
}
