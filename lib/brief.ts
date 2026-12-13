import { CHECKLISTS, TOPIC_INFO, TYPE_LABEL } from "./topics";
import type { Analysis, Flag, Item, Question } from "./types";

export interface BriefField { key: string; label: string; value: string; note?: string }

export const TBC = "To be confirmed";

/** Notes shown under a brief field when its value came from the user instead of the request. */
export const NOTE_PICKED = "Selected answer (not from the original request)";
export const NOTE_TYPED = "You typed";
export const NOTE_ALSO = "Mentioned in your typed answer (not from the original request)";
export const isUserAnswerNote = (n?: string) => !!n && (n.startsWith("Selected answer") || n.startsWith(NOTE_TYPED) || n.startsWith("Mentioned in your typed"));

/** Exact quote, marked when it came from the client's reply rather than the original request. */
function withSource(i: Item): string {
  return i.origin === "reply" ? `${i.quote!} (client reply)` : i.quote!;
}

/**
 * Builds the brief from CONFIRMED items only, using each item's exact quote.
 * Everything else is printed as "To be confirmed". No model text is used here.
 */
export function buildBrief(a: Analysis): { fields: BriefField[]; checklist: string } {
  const fields: BriefField[] = [];
  for (const t of CHECKLISTS[a.projectType]) {
    const confirmed = a.items.filter((i) => i.topic === t && i.label === "confirmed" && i.quote);
    const unclear = a.items.filter((i) => i.topic === t && i.label === "unclear" && i.quote);
    if (confirmed.length) {
      fields.push({ key: t, label: TOPIC_INFO[t].label, value: [...new Set(confirmed.map(withSource))].join("; ") });
    } else {
      fields.push({
        key: t, label: TOPIC_INFO[t].label, value: TBC,
        note: unclear.length ? `Client wrote: ${[...new Set(unclear.map((u) => `"${u.quote}"`))].join(", ")}` : undefined,
      });
    }
  }
  const covered = new Set(CHECKLISTS[a.projectType]);
  const others = a.items.filter((i) => i.label === "confirmed" && i.quote && !covered.has(i.topic));
  if (others.length) {
    fields.push({ key: "other", label: "Other confirmed details", value: [...new Set(others.map(withSource))].join("; ") });
  }

  const lines: string[] = [];
  const seen = new Set<string>();
  for (const i of a.items) {
    if (i.label === "confirmed" && i.quote && (i.category === "deliverable" || i.category === "feature") && !seen.has(i.quote.toLowerCase())) {
      seen.add(i.quote.toLowerCase());
      lines.push(`[ ] ${withSource(i)}`);
    }
  }
  for (const t of CHECKLISTS[a.projectType]) {
    if (["pages", "features", "deliverables", "content"].includes(t)) {
      const f = fields.find((x) => x.key === t);
      if (f && f.value === TBC) lines.push(`[ ] ${TOPIC_INFO[t].label}: ${TBC}`);
    }
  }
  return { fields, checklist: lines.join("\n") };
}

/** Keep unedited "[ ] Topic: To be confirmed" checklist rows synced with answers from Clarify. */
export function syncChecklistWithFields(baseChecklist: string, fields: BriefField[]): string {
  const byLine = new Map<string, BriefField>();
  for (const f of fields) {
    byLine.set(`[ ] ${f.label}: ${TBC}`, f);
  }
  return baseChecklist
    .split("\n")
    .map((line) => {
      const f = byLine.get(line);
      if (!f) return line;
      const val = f.value.trim();
      return val && val !== TBC ? `[ ] ${f.label}: ${val}` : line;
    })
    .join("\n");
}

export function buildOutOfScope(fields: BriefField[], flags: Flag[]): string {
  const lines: string[] = [];
  for (const f of fields) {
    if (!f.value.trim() || f.value.trim() === TBC) {
      lines.push(`- ${f.label}: not agreed yet (excluded unless confirmed separately)`);
    }
  }
  for (const flag of flags) {
    lines.push(`- Needs clarification: ${flag.message}`);
  }
  lines.push("- Any pages, features, extra revision rounds, or integrations not listed in the deliverables checklist require a separate quote.");
  return lines.join("\n");
}

export function briefToText(a: Analysis, fields: BriefField[], outOfScope?: string): string {
  const head = `PROJECT BRIEF (draft)\nProject type: ${TYPE_LABEL[a.projectType]}\n`;
  const base = head + fields.map((f) => `${f.label}: ${f.value}`).join("\n");
  return outOfScope?.trim() ? `${base}\n\nNOT INCLUDED UNLESS ADDED SEPARATELY\n${outOfScope.trim()}` : base;
}

export function questionsToText(qs: Question[]): string {
  const lines = qs.map((q, i) => {
    const opts = q.options?.length ? ` (Options: ${q.options.join(" / ")})` : "";
    return `${i + 1}. [${q.priority}] ${q.question}${opts}`;
  });
  return `Questions to confirm before we start:\n${lines.join("\n")}`;
}
