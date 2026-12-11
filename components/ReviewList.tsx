"use client";
import type { Item, Label } from "@/lib/types";

const STYLE: Record<Label, { chip: string; title: string }> = {
  confirmed: { chip: "bg-green-100 text-green-800 border-green-600", title: "Confirmed" },
  unclear: { chip: "bg-amber-100 text-amber-800 border-amber-600", title: "Unclear" },
  missing: { chip: "bg-red-100 text-red-800 border-red-600", title: "Missing" },
};

export default function ReviewList({
  items, activeId, onSelect,
}: { items: Item[]; activeId: string | null; onSelect: (id: string) => void }) {
  const groups: Label[] = ["confirmed", "unclear", "missing"];
  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const list = items.filter((i) => i.label === g);
        return (
          <section key={g} aria-label={STYLE[g].title}>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">
              {STYLE[g].title} ({list.length})
            </h3>
            {list.length === 0 && <p className="text-xs text-gray-500">Nothing here.</p>}
            <ul className="space-y-1.5">
              {list.map((i) => {
                const active = activeId === i.id;
                return (
                  <li key={i.id}>
                    <button
                      onClick={() => onSelect(i.id)}
                      className={`w-full rounded border px-2 py-1.5 text-left text-sm ${active ? "border-black bg-gray-100" : "border-gray-300 bg-white"} ${i.resolved ? "opacity-60" : ""}`}
                    >
                      <span className={`mr-2 inline-block rounded border px-1.5 text-[11px] font-bold ${STYLE[i.label].chip}`}>
                        {STYLE[i.label].title}
                      </span>
                      {i.origin === "reply" && (
                        <span className="mr-2 inline-block rounded border border-black px-1.5 text-[11px] font-bold">Client reply</span>
                      )}
                      {i.resolved && (
                        <span className="mr-2 inline-block rounded border border-gray-500 px-1.5 text-[11px] font-bold">Answered</span>
                      )}
                      <span className={i.resolved ? "line-through" : ""}>{i.text}</span>
                      {i.quote && <span className="block break-words text-xs italic text-gray-600">&ldquo;{i.quote}&rdquo;</span>}
                      {(active || i.label !== "confirmed") && i.why && !i.resolved && (
                        <span className="mt-0.5 block text-xs text-gray-700">{i.why}</span>
                      )}
                      {active && i.meanings && (
                        <span className="mt-0.5 block text-xs text-gray-700">
                          Could mean: {i.meanings.filter((m) => m !== "Not sure").join(" / ")}
                        </span>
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
