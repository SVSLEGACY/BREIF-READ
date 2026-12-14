"use client";
import { useEffect, useRef, useState } from "react";
import { TOPIC_INFO } from "@/lib/topics";
import type { Item } from "@/lib/types";
import StatusIcon from "./StatusIcon";

function getClarifyChoices(item: Item): string[] {
  const fromItem = (item.meanings ?? []).filter((m) => m !== "Not sure");
  if (fromItem.length >= 2) return fromItem.slice(0, 4);
  const fromTopic = (TOPIC_INFO[item.topic]?.options ?? []).filter((o) => o !== "Not sure");
  if (fromTopic.length >= 2) return fromTopic.slice(0, 4);
  return ["I will specify exact details", "Keep minimal / core scope only", "Flexible — confirm before starting"];
}

/**
 * Shows the original text with highlights and an accessible click/keyboard popover
 * for clarifying vague (`unclear`) highlights with one-tap choices.
 */
export default function HighlightedText({
  text,
  items,
  activeId,
  onSelect,
  onClarify,
}: {
  text: string;
  items: Item[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClarify?: (item: Item, choice: string) => void;
}) {
  const [popoverId, setPopoverId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const marked = items.filter((i) => i.start !== undefined && i.end !== undefined);
  const cuts = new Set<number>([0, text.length]);
  marked.forEach((i) => { cuts.add(i.start!); cuts.add(i.end!); });
  const points = [...cuts].sort((a, b) => a - b);

  const popoverItem = popoverId
    ? marked.find((i) => i.id === popoverId && i.label === "unclear" && !i.resolved) ?? null
    : null;

  function closePopover(restoreFocus = true) {
    setPopoverId(null);
    if (restoreFocus && triggerRef.current) {
      const el = triggerRef.current;
      requestAnimationFrame(() => el.focus());
    }
  }

  useEffect(() => {
    if (!popoverItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closePopover(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popoverItem]);

  useEffect(() => {
    if (popoverId && !popoverItem) setPopoverId(null);
  }, [popoverId, popoverItem]);

  const seenIds = new Set<string>();
  const pieces = [];
  for (let k = 0; k < points.length - 1; k++) {
    const a = points[k], b = points[k + 1];
    const covering = marked.filter((i) => i.start! <= a && i.end! >= b);
    covering.sort((x, y) => (x.end! - x.start!) - (y.end! - y.start!));
    const primary = covering[0];
    const isActive = Boolean(activeId && covering.some((c) => c.id === activeId));
    let markId: string | undefined;
    if (primary && !seenIds.has(primary.id)) {
      seenIds.add(primary.id);
      markId = `mark-${primary.id}`;
    }
    const isClarifiable = Boolean(primary && primary.label === "unclear" && !primary.resolved && onClarify);
    pieces.push(
      primary ? (
        <mark
          key={k}
          id={markId}
          tabIndex={0}
          role="button"
          aria-expanded={isClarifiable ? popoverItem?.id === primary.id : undefined}
          onClick={(e) => {
            onSelect(primary.id);
            if (isClarifiable) {
              triggerRef.current = e.currentTarget;
              setPopoverId((prev) => (prev === primary.id ? null : primary.id));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(primary.id);
              if (isClarifiable) {
                triggerRef.current = e.currentTarget;
                setPopoverId((prev) => (prev === primary.id ? null : primary.id));
              }
            }
          }}
          className={`cursor-pointer rounded-sm ${primary.label === "unclear" ? (primary.resolved ? "bg-green-100 text-black dark:bg-green-900/60 dark:text-white" : "mark-unclear") : "mark-confirmed"} ${isActive ? "ring-2 ring-black dark:ring-white" : ""}`}
        >
          {text.slice(a, b)}
        </mark>
      ) : (
        <span key={k}>{text.slice(a, b)}</span>
      ),
    );
  }

  return (
    <div>
      <p className="whitespace-pre-wrap break-words text-sm leading-7 [overflow-wrap:anywhere]">{pieces}</p>
      {popoverItem && onClarify && (
        <div
          role="dialog"
          aria-label="Clarify vague wording"
          className="mt-3 rounded-lg border-2 border-black bg-[#fafafb] p-3 shadow-md dark:border-white dark:bg-zinc-900"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="tag tag-unclear">
              <StatusIcon kind="warn" />
              Vague: &ldquo;{popoverItem.quote}&rdquo;
            </span>
            <button
              type="button"
              onClick={() => closePopover(true)}
              className="min-h-[44px] px-2 text-xs font-bold underline sm:min-h-0"
            >
              Close
            </button>
          </div>
          <p className="text-xs font-medium">{popoverItem.why || "This phrasing is open to interpretation."}</p>
          <p className="muted mt-2 text-[11px] font-bold uppercase tracking-wide">Settle with one tap:</p>
          <div className="mt-1.5 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
            {getClarifyChoices(popoverItem).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  onClarify(popoverItem, choice);
                  closePopover(true);
                }}
                className="min-h-[44px] w-full rounded-full border border-zinc-400 bg-[#f6f6f7] px-3 py-1 text-left text-xs font-bold hover:border-black dark:border-zinc-600 dark:bg-zinc-950 dark:hover:border-white sm:min-h-0 sm:w-auto sm:text-center"
              >
                {choice}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
