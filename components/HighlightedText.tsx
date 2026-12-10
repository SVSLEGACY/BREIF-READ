"use client";
import type { Item } from "@/lib/types";

/**
 * Shows the original request with highlights. Overlapping quotes are handled by
 * splitting the text at every boundary and colouring each piece by the shortest
 * (most specific) item that covers it.
 */
export default function HighlightedText({
  text, items, activeId, onSelect,
}: { text: string; items: Item[]; activeId: string | null; onSelect: (id: string) => void }) {
  const marked = items.filter((i) => i.start !== undefined && i.end !== undefined);
  const cuts = new Set<number>([0, text.length]);
  marked.forEach((i) => { cuts.add(i.start!); cuts.add(i.end!); });
  const points = [...cuts].sort((a, b) => a - b);

  const pieces = [];
  for (let k = 0; k < points.length - 1; k++) {
    const a = points[k], b = points[k + 1];
    const covering = marked.filter((i) => i.start! <= a && i.end! >= b);
    covering.sort((x, y) => (x.end! - x.start!) - (y.end! - y.start!));
    const primary = covering[0];
    const isActive = !!activeId && covering.some((c) => c.id === activeId);
    let cls = "";
    if (primary) {
      cls = primary.label === "unclear" ? "bg-yellow-200" : "bg-green-200";
      cls += " cursor-pointer rounded-sm";
      if (isActive) cls += " ring-2 ring-black";
    }
    pieces.push(
      primary ? (
        <mark key={k} id={`mark-${primary.id}`} className={cls} onClick={() => onSelect(primary.id)}>
          {text.slice(a, b)}
        </mark>
      ) : (
        <span key={k}>{text.slice(a, b)}</span>
      ),
    );
  }
  return <p className="whitespace-pre-wrap break-words text-sm leading-7 [overflow-wrap:anywhere]">{pieces}</p>;
}
