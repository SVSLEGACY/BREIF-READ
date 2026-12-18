"use client";
import { UI_STRINGS, type AppLang } from "@/lib/i18n";
import StatusIcon from "./StatusIcon";
import type { Item } from "@/lib/types";

function Row({ i, active, onSelect, lang = "en" }: { i: Item; active: boolean; onSelect: (id: string) => void; lang?: AppLang }) {
  const s = UI_STRINGS[lang];
  const title = i.label === "confirmed" ? (lang === "en" ? "Confirmed" : s.confirmedTag) : i.label === "unclear" ? s.unclearTag : s.missingTag;
  const kind = i.label === "confirmed" ? "ok" : i.label === "unclear" ? "warn" : "bad";
  const notSure = s.notSureLabel;
  return (
    <li>
      <button type="button" onClick={() => onSelect(i.id)} className={`row min-h-[44px] break-words sm:min-h-0 ${active ? "row-active" : ""} ${i.resolved ? "opacity-60" : ""}`}>
        <span className={`tag mr-2 tag-${i.label}`}><StatusIcon kind={kind} />{title}</span>
        {i.origin === "reply" && <span className="tag tag-plain mr-2">{lang === "en" ? "Client reply" : s.clientReplyTag}</span>}
        {i.resolved && <span className="tag tag-plain mr-2">{s.answeredTag}</span>}
        <span className={i.resolved ? "line-through" : ""}>{i.text}</span>
        {i.quote && <span className="muted block break-words text-[13px] italic">&ldquo;{i.quote}&rdquo;</span>}
        {i.label === "missing" && <span className="muted block text-[13px]">{i.why}</span>}
        {active && i.label === "unclear" && i.why && !i.resolved && <span className="mt-0.5 block text-[13px]">{i.why}</span>}
        {active && i.meanings && !i.resolved && (
          <span className="mt-0.5 block text-[13px]">
            {s.couldMean}: {i.meanings.filter((m) => m !== "Not sure" && m !== notSure).join(" / ")}
          </span>
        )}
      </button>
    </li>
  );
}

/** Review shows the problems only: vague wording and missing decisions. What is already clear is tucked away. */
export default function ReviewList({
  items, activeId, onSelect, lang = "en",
}: { items: Item[]; activeId: string | null; onSelect: (id: string) => void; lang?: AppLang }) {
  const s = UI_STRINGS[lang];
  const unclear = items.filter((i) => i.label === "unclear");
  const missing = items.filter((i) => i.label === "missing");
  const confirmed = items.filter((i) => i.label === "confirmed");
  return (
    <div className="space-y-3">
      <section aria-label="Unclear">
        <h3 className="mb-1.5 text-[13px] font-bold uppercase tracking-wide">{s.unclearTag} ({unclear.length})</h3>
        {unclear.length === 0 && <p className="muted text-[13px]">{s.noVagueFound}</p>}
        <ul className="space-y-1.5">{unclear.map((i) => <Row key={i.id} i={i} active={activeId === i.id} onSelect={onSelect} lang={lang} />)}</ul>
      </section>
      <section aria-label="Missing">
        <h3 className="mb-1.5 text-[13px] font-bold uppercase tracking-wide">{s.missingTag} ({missing.length})</h3>
        {missing.length === 0 && <p className="muted text-[13px]">{s.nothingMissing}</p>}
        <ul className="space-y-1.5">{missing.map((i) => <Row key={i.id} i={i} active={activeId === i.id} onSelect={onSelect} lang={lang} />)}</ul>
      </section>
      <details aria-label="Already clear">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-[13px] font-bold sm:min-h-0">{s.alreadyClear} ({confirmed.length})</summary>
        <ul className="mt-1.5 space-y-1">{confirmed.map((i) => <Row key={i.id} i={i} active={activeId === i.id} onSelect={onSelect} lang={lang} />)}</ul>
      </details>
    </div>
  );
}
