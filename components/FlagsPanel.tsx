"use client";
import type { Flag } from "@/lib/types";

export default function FlagsPanel({ flags, onDismiss }: { flags: Flag[]; onDismiss: (id: string) => void }) {
  if (!flags.length) return null;
  return (
    <section aria-label="Conflicts" className="mb-4 space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wide">Heads up ({flags.length})</h3>
      {flags.map((f) => (
        <div key={f.id} className={`rounded border p-2 text-sm ${f.severity === "warning" ? "border-amber-600 bg-amber-50" : "border-gray-400 bg-gray-50"}`}>
          <div className="flex items-start justify-between gap-2">
            <p>
              <span className="mr-2 rounded border border-black px-1.5 text-[11px] font-bold">{f.severity === "warning" ? "Conflict" : "Note"}</span>
              {f.message}
            </p>
            <button onClick={() => onDismiss(f.id)} className="shrink-0 text-xs font-bold underline print:hidden">Dismiss</button>
          </div>
          {f.quotes.length > 0 && (
            <p className="mt-1 break-words text-xs italic text-gray-700">{f.quotes.map((q) => `\u201C${q}\u201D`).join("  +  ")}</p>
          )}
        </div>
      ))}
    </section>
  );
}
