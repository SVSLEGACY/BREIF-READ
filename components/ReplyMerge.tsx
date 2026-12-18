"use client";
import { UI_STRINGS, type AppLang } from "@/lib/i18n";
import HighlightedText from "./HighlightedText";
import type { Item } from "@/lib/types";

export default function ReplyMerge({
  reply, setReply, onMerge, merging, error, changes, mergedReply, replyItems, activeId, onSelect, lang = "en",
}: {
  reply: string; setReply: (v: string) => void; onMerge: () => void; merging: boolean; error: string;
  changes: string[]; mergedReply: string; replyItems: Item[]; activeId: string | null; onSelect: (id: string) => void; lang?: AppLang;
}) {
  const s = UI_STRINGS[lang];
  return (
    <details className="card print:hidden" open={!!mergedReply || undefined}>
      <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-extrabold sm:min-h-0">
        {s.mergeToggleTitle}
      </summary>
      <div className="mt-3" aria-label="Client reply section">
        <p className="muted mb-2 text-[13px]">Paste it here. Answers become Confirmed (quoted from the reply) and the brief updates.</p>
        <textarea
          aria-label="Client reply"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={3}
          maxLength={3000}
          placeholder="Example: Deadline is 20 January. Budget is Rs 25,000. Minimal style please."
          className="field resize-none"
        />
        <button type="button" onClick={onMerge} disabled={merging || reply.trim().length < 2} className="btn mt-2 w-full sm:w-auto">
          {merging ? "Merging..." : s.mergeReplyBtn}
        </button>
        {error && <p role="alert" className="notice mt-2 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
        {changes.length > 0 && (
          <div className="mt-3" aria-label="What changed">
            <h3 className="text-xs font-bold uppercase tracking-wide">{s.whatChangedHeading}</h3>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{changes.map((c, i) => <li key={i} className="break-words">{c}</li>)}</ul>
          </div>
        )}
        {mergedReply && replyItems.length > 0 && (
          <div className="glass-sub mt-3 p-2.5" aria-label="Client reply highlighted">
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">{s.replyHighlightHeading}</h3>
            <HighlightedText text={mergedReply} items={replyItems} activeId={activeId} onSelect={onSelect} lang={lang} />
          </div>
        )}
      </div>
    </details>
  );
}
