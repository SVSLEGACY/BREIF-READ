"use client";
import { useEffect } from "react";
import { TBC } from "@/lib/brief";
import type { DraftSnapshot } from "@/lib/history";
import { TYPE_LABEL } from "@/lib/topics";

const STEP_NAME: Record<1 | 2 | 3 | 4, string> = {
  1: "Paste",
  2: "Review",
  3: "Clarify",
  4: "Draft",
};

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}

export default function HistoryPanel({
  open,
  items,
  activeId,
  onClose,
  onRestore,
  onDelete,
  onClear,
}: {
  open: boolean;
  items: DraftSnapshot[];
  activeId: string | null;
  onClose: () => void;
  onRestore: (entry: DraftSnapshot) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px] print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Draft history"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-300 bg-[#fafafb] p-4 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-extrabold">Drafted history ({items.length})</h2>
            <p className="muted text-xs">Saved only in your browser. Never sent or stored on a server.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost !px-2.5 !py-1 !text-xs">Close</button>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 p-4 text-center dark:border-zinc-700">
              <p className="text-sm font-bold">No drafted briefs yet</p>
              <p className="muted mt-1 text-xs">Once you analyse a client request, your progress and drafted brief appear here automatically.</p>
            </div>
          ) : (
            items.map((item) => {
              const confirmedCount = item.fields.filter((f) => f.value.trim() && f.value.trim() !== TBC).length;
              const openCount = item.fields.length - confirmedCount;
              const isCurrent = item.id === activeId;
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border p-2.5 ${isCurrent ? "border-black bg-zinc-100 dark:border-white dark:bg-zinc-800/70" : "border-zinc-300 bg-[#f6f6f7] dark:border-zinc-700 dark:bg-zinc-950"}`}
                >
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <span className="tag tag-plain">{TYPE_LABEL[item.projectType]}</span>
                    <span className="tag tag-plain">Step {item.step}: {STEP_NAME[item.step]}</span>
                    <span className="tag tag-confirmed">{item.clarityPct}% clear</span>
                    {isCurrent && <span className="tag border-black bg-black text-white dark:border-white dark:bg-white dark:text-black">Current</span>}
                  </div>
                  <p className="text-sm font-bold leading-snug">{item.title}</p>
                  <p className="muted mt-0.5 text-xs">
                    {confirmedCount} confirmed &middot; {openCount} to confirm &middot; {formatDate(item.updatedAt)}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" onClick={() => onRestore(item)} className="btn btn-sm">
                      {isCurrent ? "Stay on draft" : "Open draft"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="ml-auto text-xs font-bold text-red-700 underline dark:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="mt-3 border-t border-zinc-200 pt-2.5 text-right dark:border-zinc-800">
            <button type="button" onClick={onClear} className="text-xs font-bold text-red-700 underline dark:text-red-400">
              Clear all history
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
