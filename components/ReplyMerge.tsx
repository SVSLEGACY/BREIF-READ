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
    <section className="mt-4 rounded-lg border border-gray-300 bg-white p-3 print:hidden" aria-label="Client reply">
      <h2 className="text-sm font-extrabold">Got the client&rsquo;s answers? Paste their reply</h2>
      <p className="mb-2 text-xs text-gray-600">Answers found in the reply become Confirmed (with the reply quoted), questions that were answered disappear, and the brief and score update.</p>
      <textarea
        aria-label="Client reply"
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        rows={3}
        maxLength={3000}
        placeholder="Example: Deadline is 20 January. Budget is Rs 25,000. Minimal style please."
        className="w-full rounded border border-gray-400 p-2 text-sm"
      />
      <button
        onClick={onMerge}
        disabled={merging || reply.trim().length < 2}
        className="mt-2 rounded bg-black px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40"
      >
        {merging ? "Merging..." : "Merge reply into brief"}
      </button>
      {error && <p role="alert" className="mt-2 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {changes.length > 0 && (
        <div className="mt-3" aria-label="What changed">
          <h3 className="text-xs font-bold uppercase tracking-wide">What changed</h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
            {changes.map((c, i) => <li key={i} className="break-words">{c}</li>)}
          </ul>
        </div>
      )}
      {mergedReply && replyItems.length > 0 && (
        <div className="mt-3 rounded border border-gray-200 bg-gray-50 p-2">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">Client reply (highlighted)</h3>
          <HighlightedText text={mergedReply} items={replyItems} activeId={activeId} onSelect={onSelect} />
        </div>
      )}
    </section>
  );
}
