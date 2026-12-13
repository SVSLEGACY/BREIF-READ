"use client";
import HighlightedText from "./HighlightedText";
import type { Item } from "@/lib/types";

export default function ReplyMerge({
  reply, setReply, onMerge, merging, error, changes, mergedReply, replyItems, activeId, onSelect,
}: {
  reply: string; setReply: (v: string) => void; onMerge: () => void; merging: boolean; error: string;
  changes: string[]; mergedReply: string; replyItems: Item[]; activeId: string | null; onSelect: (id: string) => void;
}) {
  return (
    <details className="card print:hidden" open={!!mergedReply || undefined}>
      <summary className="cursor-pointer text-sm font-extrabold">I got the client&rsquo;s reply</summary>
      <div className="mt-3" aria-label="Client reply section">
        <p className="muted mb-2 text-xs">Paste it here. Answers become Confirmed (quoted from the reply) and the brief updates.</p>
        <textarea
          aria-label="Client reply"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={3}
          maxLength={3000}
          placeholder="Example: Deadline is 20 January. Budget is Rs 25,000. Minimal style please."
          className="field resize-none"
        />
        <button type="button" onClick={onMerge} disabled={merging || reply.trim().length < 2} className="btn mt-2">
          {merging ? "Merging..." : "Merge reply into brief"}
        </button>
        {error && <p role="alert" className="notice mt-2 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
        {changes.length > 0 && (
          <div className="mt-3" aria-label="What changed">
            <h3 className="text-xs font-bold uppercase tracking-wide">What changed</h3>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{changes.map((c, i) => <li key={i} className="break-words">{c}</li>)}</ul>
          </div>
        )}
        {mergedReply && replyItems.length > 0 && (
          <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-700 dark:bg-zinc-950" aria-label="Client reply highlighted">
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">Client reply (highlighted)</h3>
            <HighlightedText text={mergedReply} items={replyItems} activeId={activeId} onSelect={onSelect} />
          </div>
        )}
      </div>
    </details>
  );
}
