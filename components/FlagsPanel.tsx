"use client";
import type { Flag } from "@/lib/types";

export default function FlagsPanel({ flags, onDismiss }: { flags: Flag[]; onDismiss: (id: string) => void }) {
  if (!flags.length) return <p className="muted text-sm">No conflicts left.</p>;
  return (
    <section aria-label="Conflicts" className="space-y-2">
      {flags.map((f) => (
        <div key={f.id} className={`notice border ${f.severity === "warning" ? "border-amber-600 bg-amber-50 dark:bg-amber-950" : "border-zinc-400 bg-zinc-50 dark:bg-zinc-800"}`}>
          <div className="flex items-start justify-between gap-2">
            <p>
              <span className="tag tag-plain mr-2">{f.severity === "warning" ? "Conflict" : "Note"}</span>
              {f.message}
            </p>
            <button type="button" onClick={() => onDismiss(f.id)} className="shrink-0 text-xs font-bold underline">Dismiss</button>
          </div>
          {f.quotes.length > 0 && <p className="muted mt-1 break-words text-xs italic">{f.quotes.map((q) => `\u201C${q}\u201D`).join("  +  ")}</p>}
        </div>
      ))}
    </section>
  );
}
