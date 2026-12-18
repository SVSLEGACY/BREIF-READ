"use client";
import { useEffect, useRef, useState } from "react";
import { TOPIC_QUESTIONS_BY_LANG, UI_STRINGS, type AppLang } from "@/lib/i18n";
import { TOPIC_INFO } from "@/lib/topics";
import type { Item } from "@/lib/types";
import StatusIcon from "./StatusIcon";

function getClarifyChoices(item: Item, lang: AppLang = "en"): string[] {
  const notSure = UI_STRINGS[lang].notSureLabel;
  const keep = (x: string) => x !== "Not sure" && x !== notSure;
  const fromItem = (item.meanings ?? []).filter(keep);
  if (fromItem.length >= 2) return fromItem.slice(0, 4);
  const topicOpts = lang === "en" ? TOPIC_INFO[item.topic]?.options : TOPIC_QUESTIONS_BY_LANG[lang][item.topic]?.options;
  const fromTopic = (topicOpts ?? []).filter(keep);
  if (fromTopic.length >= 2) return fromTopic.slice(0, 4);
  return (TOPIC_INFO[item.topic]?.options ?? ["I will specify exact details", "Keep minimal / core scope only", "Flexible — confirm before starting"])
    .filter(keep)
    .slice(0, 4);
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
  lang = "en",
}: {
  text: string;
  items: Item[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClarify?: (item: Item, choice: string) => void;
  lang?: AppLang;
}) {
  const s = UI_STRINGS[lang];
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
          className={`cursor-pointer rounded-sm py-0.5 sm:py-0 ${primary.label === "unclear" ? (primary.resolved ? "bg-green-100 text-black dark:bg-green-900/60 dark:text-white" : "mark-unclear") : "mark-confirmed"} ${isActive ? "ring-2 ring-ink dark:ring-ink-pale" : ""}`}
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
      <p className="whitespace-pre-wrap break-words text-[15px] leading-7 [overflow-wrap:anywhere]">{pieces}</p>
      {popoverItem && onClarify && (
        <div
          role="dialog"
          aria-label="Clarify vague wording"
          className="glass-surface mt-3 rounded-2xl p-3"
        >
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <span className="tag tag-unclear min-w-0 break-words">
              <StatusIcon kind="warn" />
              <span className="break-words">{s.vagueLabel}: &ldquo;{popoverItem.quote}&rdquo;</span>
            </span>
            <button
              type="button"
              onClick={() => closePopover(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center px-2 text-xs font-bold underline sm:min-h-0"
            >
              {s.closeBtn}
            </button>
          </div>
          <p className="text-xs font-medium">{popoverItem.why || "This phrasing is open to interpretation."}</p>
          <p className="muted mt-2 text-[11px] font-bold uppercase tracking-wide">{s.settleOneTap}</p>
          <div className="mt-1.5 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
            {getClarifyChoices(popoverItem, lang).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  onClarify(popoverItem, choice);
                  closePopover(true);
                }}
                className="glass-chip min-h-[44px] w-full px-3 py-1 text-left text-xs font-bold sm:min-h-0 sm:w-auto sm:text-center"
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
