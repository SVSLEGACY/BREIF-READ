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
    setSummaryTone(defaultTone);
    setFromIdx(0);
    setToIdx(Math.max(0, snapshots.length - 1));
    if (!open) {
      setTab(hasActiveBrief && snapshots.length > 0 ? "revisions" : "drafts");
    }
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

  const hasDiffChanges = Boolean(diff && (diff.added.length > 0 || diff.changed.length > 0 || diff.removed.length > 0));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-sm print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Draft history"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="glass-surface glass-overlay flex h-[100dvh] w-full max-w-xl flex-col !rounded-none border-l p-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:h-full sm:!rounded-l-2xl sm:p-4">
        <div className="mb-3 flex items-start justify-between gap-2 border-b border-zinc-200/80 pb-3 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold">History &amp; changes</h2>
            <p className="muted text-xs">Track what changed since the first message, or open a saved brief. Browser-only.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost btn-sm shrink-0 !px-3 !py-1 !text-xs">Close</button>
        </div>

        <div className="mb-3 flex gap-1.5" role="tablist" aria-label="History sections">
          {hasActiveBrief && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "revisions"}
              onClick={() => setTab("revisions")}
              className={`min-h-[44px] flex-1 px-2.5 py-1.5 text-xs sm:min-h-0 sm:flex-none sm:px-3 ${tab === "revisions" ? "glass-chip-active" : "glass-chip"}`}
            >
              Changes &amp; versions ({snapshots.length})
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === "drafts"}
            onClick={() => setTab("drafts")}
            className={`min-h-[44px] flex-1 px-2.5 py-1.5 text-xs sm:min-h-0 sm:flex-none sm:px-3 ${tab === "drafts" ? "glass-chip-active" : "glass-chip"}`}
          >
            Saved briefs ({items.length})
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto pr-1">
          {tab === "revisions" && hasActiveBrief && (
            <>
              <section aria-label="Scope-creep diff" className="glass-sub p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold">What changed</h3>
                    <p className="muted text-xs">Compares two saved versions so new requests or updated answers stand out.</p>
                  </div>
                  {diff && diff.clarityDelta !== 0 && (
                    <span className="tag tag-confirmed">
                      Clarity {diff.clarityDelta > 0 ? "+" : ""}{diff.clarityDelta}%
                    </span>
                  )}
                </div>

                {snapshots.length < 2 ? (
                  <p className="muted rounded-lg border border-dashed border-zinc-300/80 p-3 text-xs dark:border-zinc-700">
                    Only your starting message is saved so far. Once you apply answers, merge a client reply, or save a version below, you can compare what changed here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                      <select
                        id="diff-from"
                        aria-label="Compare from snapshot"
                        value={Math.min(fromIdx, snapshots.length - 1)}
                        onChange={(e) => setFromIdx(Number(e.target.value))}
                        className="field min-h-[44px] !py-1.5 text-base sm:min-h-0 sm:!text-xs"
                      >
                        {snapshots.map((s, i) => (
                          <option key={s.id} value={i}>
                            {i === 0 ? `Start: ${s.label}` : `#${i + 1}: ${s.label}`} ({s.clarityPct}%)
                          </option>
                        ))}
                      </select>
                      <span className="muted hidden text-center text-xs font-bold sm:inline" aria-hidden="true">&rarr;</span>
                      <select
                        id="diff-to"
                        aria-label="Compare to snapshot"
                        value={Math.min(toIdx, snapshots.length - 1)}
                        onChange={(e) => setToIdx(Number(e.target.value))}
                        className="field min-h-[44px] !py-1.5 text-base sm:min-h-0 sm:!text-xs"
                      >
                        {snapshots.map((s, i) => (
                          <option key={s.id} value={i}>
                            {i === snapshots.length - 1 ? `Latest: ${s.label}` : `#${i + 1}: ${s.label}`} ({s.clarityPct}%)
                          </option>
                        ))}
                      </select>
                    </div>

                    {diff && (
                      <div className="space-y-2.5 text-xs">
                        {!hasDiffChanges && (
                          <p className="muted rounded-lg bg-white/55 px-3 py-2 dark:bg-white/5">
                            No differences yet between these two versions. Edit fields, apply answers, or merge a client reply to track scope changes.
                          </p>
                        )}

                        {diff.added.length > 0 && (
                          <div>
                            <p className="mb-1 font-bold text-green-800 dark:text-green-300">Added ({diff.added.length})</p>
                            <ul className="space-y-1">
                              {diff.added.map((e) => (
                                <li key={e.key} className="glass-sub-emerald p-2">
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
                                <li key={e.key} className="notice border-amber-500/50 bg-amber-50/70 p-2 dark:border-amber-500/45 dark:bg-amber-950/45">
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
                                <li key={e.key} className="notice border-red-500/45 bg-red-50/70 p-2 dark:border-red-500/40 dark:bg-red-950/45">
                                  <span className="font-bold">{e.label}:</span>{" "}
                                  <span className="muted line-through">{e.before}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {diff.unchanged.length > 0 && (
                          <details>
                            <summary className="muted cursor-pointer font-bold">Unchanged items ({diff.unchanged.length})</summary>
                            <ul className="mt-1 space-y-0.5 pl-4 text-[11px]">
                              {diff.unchanged.map((e) => (
                                <li key={e.key} className="list-disc">
                                  <span className="font-semibold">{e.label}:</span> {e.after ?? TBC}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}

                        {hasDiffChanges && (
                          <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-800">
                            <p className="mb-1.5 text-[11px] font-bold">Share this change update with the client:</p>
                            <div className="mb-2 flex flex-col gap-2 sm:mb-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                              <div className="flex flex-wrap gap-1.5 sm:gap-1" role="group" aria-label="Change summary tone">
                                {(["standard", "whatsapp", "email"] as const).map((t) => (
                                  <button
                                    key={t}
                                    type="button"
                                    aria-pressed={summaryTone === t}
                                    onClick={() => setSummaryTone(t)}
                                    className={`min-h-[44px] flex-1 whitespace-nowrap px-2.5 py-1 text-[11px] sm:min-h-0 sm:flex-none sm:py-0.5 ${
                                      summaryTone === t ? "glass-chip-active" : "glass-chip"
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
                              className="field resize-none text-base sm:!text-xs"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section aria-label="Snapshot timeline" className="glass-sub p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">Saved versions ({snapshots.length}/20)</h3>
                </div>
                <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") submitSnapshot(); }}
                    maxLength={120}
                    placeholder="Add note to save current version (e.g. After client call)"
                    aria-label="Snapshot note"
                    className="field min-h-[44px] w-full min-w-0 flex-1 !py-1.5 text-base sm:min-h-0 sm:w-auto sm:min-w-[180px] sm:!text-xs"
                  />
                  <button type="button" onClick={submitSnapshot} className="btn btn-sm w-full sm:w-auto">
                    Save snapshot
                  </button>
                </div>
                <ol className="space-y-1.5">
                  {snapshots.map((snap, idx) => {
                    const prev = idx > 0 ? snapshots[idx - 1] : null;
                    const delta = prev ? snap.clarityPct - prev.clarityPct : 0;
                    return (
                      <li key={snap.id} className="rounded-xl border border-white/60 bg-white/50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-ink dark:text-ink-pale">
                            {idx === 0 ? "Start" : `#${idx + 1}`}
                          </span>
                          <span className="font-bold">{snap.label}</span>
                          <span className="tag tag-plain !px-1.5 !py-0 !text-[11px]">
                            {snap.clarityPct}% clear{prev && delta !== 0 ? ` (${delta > 0 ? "+" : ""}${delta}%)` : ""}
                          </span>
                          <span className="muted ml-auto text-[11px]">{formatDate(snap.timestamp)}</span>
                        </div>
                        {snap.note && <p className="muted mt-1 italic">&ldquo;{snap.note}&rdquo;</p>}
                      </li>
                    );
                  })}
                </ol>
              </section>
            </>
          )}

          {tab === "drafts" && (
            <>
              {items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-300 p-4 text-center dark:border-zinc-700">
                  <p className="text-sm font-bold">No saved briefs yet</p>
                  <p className="muted mt-1 text-xs">Once you analyse a client request, it saves here automatically.</p>
                </div>
              ) : (
                items.map((item) => {
                  const confirmedCount = item.fields.filter((f) => f.value.trim() && f.value.trim() !== TBC).length;
                  const openCount = item.fields.length - confirmedCount;
                  const isCurrent = item.id === activeId;
                  return (
                    <div
                      key={item.id}
                      className={`glass-sub p-3 ${isCurrent ? "!border-ink dark:!border-ink-pale" : ""}`}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="muted text-[11px] font-bold">
                          {TYPE_LABEL[item.projectType]} &middot; Step {item.step}: {STEP_NAME[item.step]} &middot; {item.clarityPct}% clear
                        </span>
                        {isCurrent && <span className="tag border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink">Current</span>}
                      </div>
                      <p className="text-sm font-bold leading-snug">{item.title}</p>
                      <p className="muted mt-0.5 text-xs">
                        {confirmedCount} confirmed &middot; {openCount} open &middot; {formatDate(item.updatedAt)}
                      </p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button type="button" onClick={() => onRestore(item)} className="btn btn-sm">
                          {isCurrent ? "Continue editing" : "Open brief"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          className="ml-auto inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-red-700 underline dark:text-red-400 sm:min-h-0 sm:px-0"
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
                  <button type="button" onClick={onClear} className="inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-red-700 underline dark:text-red-400 sm:min-h-0 sm:px-0">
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
