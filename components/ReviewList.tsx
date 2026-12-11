"use client";
import type { Item } from "@/lib/types";

/** Confirmed and Unclear items. Missing items are shown as questions (see QuestionsPanel). */
export default function ReviewList({
  items, activeId, onSelect,
}: { items: Item[]; activeId: string | null; onSelect: (id: string) => void }) {
  const groups: { key: "confirmed" | "unclear"; title: string; empty: string }[] = [
    { key: "confirmed", title: "Confirmed", empty: "Nothing was clearly stated yet." },
    { key: "unclear", title: "Unclear", empty: "No vague wording found." },
  ];
  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const list = items.filter((i) => i.label === g.key);
        return (
          <section key={g.key} aria-label={g.title}>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide">{g.title} ({list.length})</h3>
            {list.length === 0 && <p className="muted text-xs">{g.empty}</p>}
            <ul className="space-y-1.5">
              {list.map((i) => {
                const active = activeId === i.id;
                return (
                  <li key={i.id}>
                    <button onClick={() => onSelect(i.id)} className={`row ${active ? "row-active" : ""} ${i.resolved ? "opacity-60" : ""}`}>
                      <span className={`tag mr-2 tag-${i.label}`}>{g.title}</span>
                      {i.origin === "reply" && <span className="tag tag-plain mr-2">Client reply</span>}
                      {i.resolved && <span className="tag tag-plain mr-2">Answered</span>}
                      <span className={i.resolved ? "line-through" : ""}>{i.text}</span>
                      {i.quote && <span className="muted block break-words text-xs italic">&ldquo;{i.quote}&rdquo;</span>}
                      {active && i.why && !i.resolved && <span className="mt-0.5 block text-xs">{i.why}</span>}
                      {active && i.meanings && (
                        <span className="mt-0.5 block text-xs">Could mean: {i.meanings.filter((m) => m !== "Not sure").join(" / ")}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
