"use client";
import StatusIcon from "./StatusIcon";
import type { Item } from "@/lib/types";

function Row({ i, active, onSelect }: { i: Item; active: boolean; onSelect: (id: string) => void }) {
  const title = i.label === "confirmed" ? "Confirmed" : i.label === "unclear" ? "Unclear" : "Missing";
  const kind = i.label === "confirmed" ? "ok" : i.label === "unclear" ? "warn" : "bad";
  return (
    <li>
      <button type="button" onClick={() => onSelect(i.id)} className={`row min-h-[44px] sm:min-h-0 ${active ? "row-active" : ""} ${i.resolved ? "opacity-60" : ""}`}>
        <span className={`tag mr-2 tag-${i.label}`}><StatusIcon kind={kind} />{title}</span>
        {i.origin === "reply" && <span className="tag tag-plain mr-2">Client reply</span>}
        {i.resolved && <span className="tag tag-plain mr-2">Answered</span>}
        <span className={i.resolved ? "line-through" : ""}>{i.text}</span>
        {i.quote && <span className="muted block break-words text-xs italic">&ldquo;{i.quote}&rdquo;</span>}
        {i.label === "missing" && <span className="muted block text-xs">{i.why}</span>}
        {active && i.label === "unclear" && i.why && !i.resolved && <span className="mt-0.5 block text-xs">{i.why}</span>}
        {active && i.meanings && !i.resolved && <span className="mt-0.5 block text-xs">Could mean: {i.meanings.filter((m) => m !== "Not sure").join(" / ")}</span>}
      </button>
    </li>
  );
}

/** Review shows the problems only: vague wording and missing decisions. What is already clear is tucked away. */
export default function ReviewList({
  items, activeId, onSelect,
}: { items: Item[]; activeId: string | null; onSelect: (id: string) => void }) {
  const unclear = items.filter((i) => i.label === "unclear");
  const missing = items.filter((i) => i.label === "missing");
  const confirmed = items.filter((i) => i.label === "confirmed");
  return (
    <div className="space-y-3">
      <section aria-label="Unclear">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">Unclear ({unclear.length})</h3>
        {unclear.length === 0 && <p className="muted text-xs">No vague wording found.</p>}
        <ul className="space-y-1">{unclear.map((i) => <Row key={i.id} i={i} active={activeId === i.id} onSelect={onSelect} />)}</ul>
      </section>
      <section aria-label="Missing">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wide">Missing ({missing.length})</h3>
        {missing.length === 0 && <p className="muted text-xs">Nothing missing.</p>}
        <ul className="space-y-1">{missing.map((i) => <Row key={i.id} i={i} active={activeId === i.id} onSelect={onSelect} />)}</ul>
      </section>
      <details aria-label="Already clear">
        <summary className="cursor-pointer text-xs font-bold">Already clear ({confirmed.length})</summary>
        <ul className="mt-1.5 space-y-1">{confirmed.map((i) => <Row key={i.id} i={i} active={activeId === i.id} onSelect={onSelect} />)}</ul>
      </details>
    </div>
  );
}
