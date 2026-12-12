"use client";
import CopyButton from "./CopyButton";

/** The client's original message next to the clear final message built from the brief. */
export default function BeforeAfter({ before, after }: { before: string; after: string }) {
  return (
    <section className="card" aria-label="Before and after">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">Before and after</h2>
        <CopyButton label="Copy final message" getText={() => after} />
      </div>
      <div className="grid min-w-0 gap-3 md:grid-cols-2">
        <div className="min-w-0 rounded-lg border border-zinc-300 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-950" aria-label="Before">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">Before: the client&rsquo;s message</h3>
          <p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{before}</p>
        </div>
        <div className="min-w-0 rounded-lg border border-green-600 bg-green-50 p-3 dark:border-green-500 dark:bg-green-950" aria-label="After">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">After: the clear final message</h3>
          <p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{after}</p>
        </div>
      </div>
      <p className="muted mt-2 text-xs">Built only from what was stated or answered. Anything marked &ldquo;your answer&rdquo; came from you, not the original message.</p>
    </section>
  );
}
