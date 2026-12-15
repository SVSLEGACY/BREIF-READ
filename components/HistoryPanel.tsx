"use client";
import { useEffect, useMemo, useState } from "react";
import { TBC } from "@/lib/brief";
import { diffSnapshots, formatChangeSummary, stripSourceSuffix } from "@/lib/diff";
import type { FinalTone } from "@/lib/final";
import type { DraftSnapshot } from "@/lib/history";
import type { BriefSnapshot } from "@/lib/snapshots";
import { TYPE_LABEL } from "@/lib/topics";
import CopyButton from "./CopyButton";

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
  snapshots,
  hasActiveBrief,
  defaultTone,
  onClose,
  onRestore,
  onDelete,
  onClear,
  onSaveSnapshot,
}: {
  open: boolean;
  items: DraftSnapshot[];
  activeId: string | null;
  snapshots: BriefSnapshot[];
  hasActiveBrief: boolean;
  defaultTone: FinalTone;
  onClose: () => void;
  onRestore: (entry: DraftSnapshot) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onSaveSnapshot: (note?: string) => void;
}) {
  const [tab, setTab] = useState<"revisions" | "drafts">(hasActiveBrief ? "revisions" : "drafts");
  const [note, setNote] = useState("");
  const [fromIdx, setFromIdx] = useState(0);
  const [toIdx, setToIdx] = useState(Math.max(0, snapshots.length - 1));
  const [summaryTone, setSummaryTone] = useState<FinalTone>(defaultTone);

  useEffect(() => {
    if (!open) return;
    setTab(hasActiveBrief && snapshots.length > 0 ? "revisions" : "drafts");
    setSummaryTone(defaultTone);
    setFromIdx(0);
    setToIdx(Math.max(0, snapshots.length - 1));
  }, [open, hasActiveBrief, snapshots.length, defaultTone]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const safeFrom = snapshots[Math.min(fromIdx, Math.max(0, snapshots.length - 1))];
  const safeTo = snapshots[Math.min(toIdx, Math.max(0, snapshots.length - 1))];
  const origSnap = snapshots[0];

  const diff = useMemo(() => {
    if (!safeFrom || !safeTo || snapshots.length < 2) return null;
    return diffSnapshots(safeFrom, safeTo, origSnap);
  }, [safeFrom, safeTo, origSnap, snapshots.length]);

  const summaryText = useMemo(() => {
    if (!safeFrom || !safeTo || !diff) return "";
    return formatChangeSummary(safeFrom, safeTo, diff, summaryTone);
  }, [safeFrom, safeTo, diff, summaryTone]);

  if (!open) return null;

  function submitSnapshot() {
    onSaveSnapshot(note);
    setNote("");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px] print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Draft history"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-zinc-300 bg-white p-4 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
        <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-extrabold">History &amp; revisions</h2>
            <p className="muted text-xs">Saved only in your browser. Never sent or stored on a server.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost !px-2.5 !py-1 !text-xs">Close</button>
        </div>

        <div className="mb-3 flex gap-1.5" role="tablist" aria-label="History sections">
          {hasActiveBrief && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "revisions"}
              onClick={() => setTab("revisions")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                tab === "revisions"
                  ? "border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
                  : "border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
              }`}
            >
              Revisions &amp; diff ({snapshots.length})
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === "drafts"}
            onClick={() => setTab("drafts")}
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
              tab === "drafts"
                ? "border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
                : "border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
            }`}
          >
            Saved drafts ({items.length})
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {tab === "revisions" && hasActiveBrief && (
            <>
              <div className="rounded-lg border border-zinc-300 bg-zinc-50 p-2.5 dark:border-zinc-700 dark:bg-zinc-950">
                <p className="mb-1.5 text-xs font-bold">Save a snapshot of your current brief</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={120}
                    placeholder="Optional note (e.g. After call with client)"
                    aria-label="Snapshot note"
                    className="field min-w-[180px] flex-1 !py-1 !text-xs"
                  />
                  <button type="button" onClick={submitSnapshot} className="btn btn-sm">
                    Save snapshot
                  </button>
                </div>
              </div>

              <section aria-label="Snapshot timeline">
                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide">Revision timeline ({snapshots.length}/20)</h3>
                <ol className="space-y-1.5">
                  {snapshots.map((snap, idx) => {
                    const prev = idx > 0 ? snapshots[idx - 1] : null;
                    const delta = prev ? snap.clarityPct - prev.clarityPct : 0;
                    const deltaLabel = prev ? `${delta >= 0 ? "+" : ""}${delta}%` : "Baseline";
                    return (
                      <li key={snap.id} className="rounded-lg border border-zinc-300 bg-zinc-50 p-2 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="tag border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink">
                            {idx === 0 ? "Original" : `#${idx + 1}`}
                          </span>
                          <span className="font-bold">{snap.label}</span>
                          <span className="tag tag-confirmed">{snap.clarityPct}% ({deltaLabel})</span>
                          <span className="tag tag-plain">Risk: {snap.riskLevel}</span>
                          <span className="muted ml-auto text-[11px]">{formatDate(snap.timestamp)}</span>
                        </div>
                        {snap.note && <p className="muted mt-1 italic">&ldquo;{snap.note}&rdquo;</p>}
                      </li>
                    );
                  })}
                </ol>
              </section>

              <section aria-label="Scope-creep diff" className="rounded-lg border border-zinc-300 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-950">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide">Scope-creep comparison</h3>
                  {diff && (
                    <span className="tag tag-plain">
                      Clarity {diff.clarityDelta >= 0 ? "+" : ""}{diff.clarityDelta}%
                    </span>
                  )}
                </div>

                {snapshots.length < 2 ? (
                  <p className="muted text-xs">
                    Merge a client reply, apply typed answers, or save a manual snapshot to compare scope changes against the original request.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <label htmlFor="diff-from" className="mb-0.5 block text-[11px] font-bold">From snapshot</label>
                        <select
                          id="diff-from"
                          aria-label="Compare from snapshot"
                          value={Math.min(fromIdx, snapshots.length - 1)}
                          onChange={(e) => setFromIdx(Number(e.target.value))}
                          className="field !py-1 !text-xs"
                        >
                          {snapshots.map((s, i) => (
                            <option key={s.id} value={i}>
                              {i === 0 ? `Original: ${s.label}` : `#${i + 1}: ${s.label}`} ({s.clarityPct}%)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="diff-to" className="mb-0.5 block text-[11px] font-bold">To snapshot</label>
                        <select
                          id="diff-to"
                          aria-label="Compare to snapshot"
                          value={Math.min(toIdx, snapshots.length - 1)}
                          onChange={(e) => setToIdx(Number(e.target.value))}
                          className="field !py-1 !text-xs"
                        >
                          {snapshots.map((s, i) => (
                            <option key={s.id} value={i}>
                              {i === snapshots.length - 1 ? `Latest: ${s.label}` : `#${i + 1}: ${s.label}`} ({s.clarityPct}%)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {diff && (
                      <div className="space-y-2 text-xs">
                        {diff.added.length === 0 && diff.changed.length === 0 && diff.removed.length === 0 && (
                          <p className="muted">No topic-level differences between these two snapshots.</p>
                        )}

                        {diff.added.length > 0 && (
                          <div>
                            <p className="mb-1 font-bold text-green-800 dark:text-green-300">Added ({diff.added.length})</p>
                            <ul className="space-y-1">
                              {diff.added.map((e) => (
                                <li key={e.key} className="rounded border border-green-600/50 bg-green-50 p-2 dark:border-green-500/50 dark:bg-green-950/60">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold">{e.label}</span>
                                    {e.source && <span className="tag tag-plain">{e.source}</span>}
                                    {e.addedAfterOriginal && <span className="tag tag-unclear">Added after original request</span>}
                                  </div>
                                  <p className="mt-0.5 break-words">{stripSourceSuffix(e.after)}</p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {diff.changed.length > 0 && (
                          <div>
                            <p className="mb-1 font-bold text-amber-800 dark:text-amber-300">Changed ({diff.changed.length})</p>
                            <ul className="space-y-1">
                              {diff.changed.map((e) => (
                                <li key={e.key} className="rounded border border-amber-600/50 bg-amber-50 p-2 dark:border-amber-500/50 dark:bg-amber-950/50">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold">{e.label}</span>
                                    {e.source && <span className="tag tag-plain">{e.source}</span>}
                                    {e.addedAfterOriginal && <span className="tag tag-unclear">Added after original request</span>}
                                  </div>
                                  <p className="mt-0.5 break-words"><span className="muted line-through">{stripSourceSuffix(e.before)}</span> &rarr; {stripSourceSuffix(e.after)}</p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {diff.removed.length > 0 && (
                          <div>
                            <p className="mb-1 font-bold text-red-700 dark:text-red-400">Removed ({diff.removed.length})</p>
                            <ul className="space-y-1">
                              {diff.removed.map((e) => (
                                <li key={e.key} className="rounded border border-red-600/40 bg-red-50 p-2 dark:border-red-500/40 dark:bg-red-950/50">
                                  <span className="font-bold">{e.label}:</span>{" "}
                                  <span className="muted line-through">{e.before}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {diff.unchanged.length > 0 && (
                          <details>
                            <summary className="muted cursor-pointer font-bold">Unchanged ({diff.unchanged.length})</summary>
                            <ul className="mt-1 space-y-0.5 pl-4 text-[11px]">
                              {diff.unchanged.map((e) => (
                                <li key={e.key} className="list-disc">
                                  <span className="font-semibold">{e.label}:</span> {e.after ?? TBC}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}

                        <div className="border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1" role="group" aria-label="Change summary tone">
                              {(["standard", "whatsapp", "email"] as const).map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  aria-pressed={summaryTone === t}
                                  onClick={() => setSummaryTone(t)}
                                  className={`rounded-full border px-2 py-0.5 text-[11px] ${
                                    summaryTone === t
                                      ? "border-ink bg-ink font-bold text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
                                      : "border-zinc-400 bg-white font-medium text-zinc-600 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-300"
                                  }`}
                                >
                                  {t === "standard" ? "Standard" : t === "whatsapp" ? "WhatsApp" : "Formal Email"}
                                </button>
                              ))}
                            </div>
                            <CopyButton label="Copy change summary" getText={() => summaryText} />
                          </div>
                          <textarea
                            readOnly
                            aria-label="Change summary preview"
                            value={summaryText}
                            rows={Math.max(3, Math.min(8, summaryText.split("\n").length + 1))}
                            className="field resize-none !text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {tab === "drafts" && (
            <>
              {items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-300 p-4 text-center dark:border-zinc-700">
                  <p className="text-sm font-bold">No drafted briefs yet</p>
                  <p className="muted mt-1 text-xs">Once you analyse a client request, your progress and drafted brief appear here automatically.</p>
                </div>
              ) : (
                items.map((item) => {
                  const confirmedCount = item.fields.filter((f) => f.value.trim() && f.value.trim() !== TBC).length;
                  const openCount = item.fields.length - confirmedCount;
                  const snapCount = item.snapshots?.length ?? 0;
                  const isCurrent = item.id === activeId;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-lg border p-2.5 ${isCurrent ? "border-ink bg-zinc-100 dark:border-ink-pale dark:bg-zinc-800/70" : "border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950"}`}
                    >
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="tag tag-plain">{TYPE_LABEL[item.projectType]}</span>
                        <span className="tag tag-plain">Step {item.step}: {STEP_NAME[item.step]}</span>
                        <span className="tag tag-confirmed">{item.clarityPct}% clear</span>
                        {snapCount > 0 && <span className="tag tag-plain">{snapCount} rev</span>}
                        {isCurrent && <span className="tag border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink">Current</span>}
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

              {items.length > 0 && (
                <div className="border-t border-zinc-200 pt-2.5 text-right dark:border-zinc-800">
                  <button type="button" onClick={onClear} className="text-xs font-bold text-red-700 underline dark:text-red-400">
                    Clear all history
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
