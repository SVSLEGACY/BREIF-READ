import { isUserAnswerNote, TBC, type BriefField } from "./brief";
import type { FinalTone } from "./final";
import type { BriefSnapshot, VerifiedSnapshotItem } from "./snapshots";
import { TOPIC_INFO } from "./topics";
import type { Topic } from "./types";

export type ChangeSource = "quote" | "client reply" | "your answer";

export interface DiffEntry {
  key: string;
  label: string;
  kind: "added" | "changed" | "removed" | "unchanged";
  before?: string;
  after?: string;
  source?: ChangeSource;
  addedAfterOriginal: boolean;
}

export interface SnapshotDiff {
  added: DiffEntry[];
  changed: DiffEntry[];
  removed: DiffEntry[];
  unchanged: DiffEntry[];
  clarityDelta: number;
  outOfScopeChanged: boolean;
  checklistChanged: boolean;
}

function isConcrete(val?: string): boolean {
  const v = (val ?? "").trim();
  return Boolean(v && v !== TBC);
}

function sourceForField(field: BriefField | undefined, items: VerifiedSnapshotItem[]): ChangeSource {
  if (!field) return "quote";
  if (isUserAnswerNote(field.note)) return "your answer";
  if (field.value.includes("(client reply)")) return "client reply";
  const match = items.find((i) => i.topic === field.key && i.status === "confirmed");
  if (match?.source === "reply") return "client reply";
  if (match?.source === "user") return "your answer";
  return "quote";
}

function fieldMap(snap: BriefSnapshot): Map<string, BriefField> {
  const map = new Map<string, BriefField>();
  for (const f of snap.fields) {
    map.set(f.key, f);
  }
  // Include any extra confirmed item topics not already represented in fields (order-independent)
  for (const it of snap.items) {
    if (it.status !== "confirmed" || map.has(it.topic)) continue;
    const text = (it.answer ?? it.quote ?? "").trim();
    if (!text) continue;
    const label = TOPIC_INFO[it.topic as Topic]?.label ?? it.topic;
    map.set(it.topic, { key: it.topic, label, value: text });
  }
  return map;
}

/**
 * Pure diff between two snapshots (`before` -> `after`).
 * Pass `original` (usually snapshots[0]) to accurately tag topics that grew after the initial request.
 */
export function diffSnapshots(
  before: BriefSnapshot,
  after: BriefSnapshot,
  original: BriefSnapshot = before,
): SnapshotDiff {
  const beforeMap = fieldMap(before);
  const afterMap = fieldMap(after);
  const origMap = fieldMap(original);

  const keys: string[] = [];
  const seen = new Set<string>();
  for (const k of [...beforeMap.keys(), ...afterMap.keys()]) {
    if (!seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  }

  const added: DiffEntry[] = [];
  const changed: DiffEntry[] = [];
  const removed: DiffEntry[] = [];
  const unchanged: DiffEntry[] = [];

  for (const key of keys) {
    const bf = beforeMap.get(key);
    const af = afterMap.get(key);
    const of = origMap.get(key);
    const label = af?.label ?? bf?.label ?? TOPIC_INFO[key as Topic]?.label ?? key;

    const bVal = bf?.value.trim() || TBC;
    const aVal = af?.value.trim() || TBC;
    const bConcrete = isConcrete(bVal);
    const aConcrete = isConcrete(aVal);
    const wasConcreteInOriginal = isConcrete(of?.value);

    if (!bConcrete && aConcrete) {
      added.push({
        key,
        label,
        kind: "added",
        after: aVal,
        source: sourceForField(af, after.items),
        addedAfterOriginal: !wasConcreteInOriginal,
      });
    } else if (bConcrete && !aConcrete) {
      removed.push({
        key,
        label,
        kind: "removed",
        before: bVal,
        addedAfterOriginal: false,
      });
    } else if (bConcrete && aConcrete && bVal !== aVal) {
      changed.push({
        key,
        label,
        kind: "changed",
        before: bVal,
        after: aVal,
        source: sourceForField(af, after.items),
        addedAfterOriginal: !wasConcreteInOriginal,
      });
    } else {
      unchanged.push({
        key,
        label,
        kind: "unchanged",
        ...(aConcrete ? { after: aVal } : {}),
        addedAfterOriginal: false,
      });
    }
  }

  return {
    added,
    changed,
    removed,
    unchanged,
    clarityDelta: after.clarityPct - before.clarityPct,
    outOfScopeChanged: before.outOfScope.trim() !== after.outOfScope.trim(),
    checklistChanged: before.checklist.trim() !== after.checklist.trim(),
  };
}

function formatShortDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString();
  }
}

/** Build a polite, strictly verified client summary of changes between two snapshots. */
/** Field values carry a "(client reply)" suffix; the source tag already says so. */
export function stripSourceSuffix(v: string | undefined): string {
  return (v ?? "").replace(/\s*\(client reply\)\s*$/i, "").trim();
}

export function formatChangeSummary(
  before: BriefSnapshot,
  after: BriefSnapshot,
  diff: SnapshotDiff,
  tone: FinalTone = "standard",
): string {
  const sinceDate = formatShortDate(before.timestamp);
  const bullet = tone === "whatsapp" ? "•" : "-";

  const addedLines = diff.added.map(
    (e) => `${bullet} ${e.label}: ${stripSourceSuffix(e.after)} (${e.source ?? "quote"}${e.addedAfterOriginal ? ", added after original request" : ""})`,
  );
  const changedLines = diff.changed.map(
    (e) => `${bullet} ${e.label}: "${stripSourceSuffix(e.before)}" -> "${stripSourceSuffix(e.after)}" (${e.source ?? "quote"})`,
  );
  const removedLines = diff.removed.map(
    (e) => `${bullet} ${e.label}: cleared (was "${stripSourceSuffix(e.before)}")`,
  );

  const hasChanges = addedLines.length > 0 || changedLines.length > 0 || removedLines.length > 0;
  if (!hasChanges) {
    return `No confirmed scope changes between "${before.label}" (${sinceDate}) and "${after.label}".`;
  }

  if (tone === "whatsapp") {
    const out = [`*Scope Update (since ${sinceDate})*`];
    if (addedLines.length) out.push("", "*Added:*", ...addedLines);
    if (changedLines.length) out.push("", "*Updated:*", ...changedLines);
    if (removedLines.length) out.push("", "*Removed / Re-opened:*", ...removedLines);
    out.push("", "Please review these updates and confirm before we proceed.");
    return out.join("\n");
  }

  if (tone === "email") {
    const out = [
      `Subject: Brief Scope Update Summary (Since ${sinceDate})`,
      "",
      "Hi,",
      "",
      `Since the "${before.label}" snapshot on ${sinceDate}, here are the confirmed updates to our brief:`,
    ];
    if (addedLines.length) out.push("", "Added to scope:", ...addedLines);
    if (changedLines.length) out.push("", "Updated details:", ...changedLines);
    if (removedLines.length) out.push("", "Moved back to To be confirmed:", ...removedLines);
    out.push("", "Please confirm if these scope additions/changes look accurate so we can keep the timeline and estimate aligned.", "", "Best regards,");
    return out.join("\n");
  }

  const out = [`Since the ${before.label.toLowerCase()} on ${sinceDate}, these updates were recorded:`];
  if (addedLines.length) out.push("", "Added:", ...addedLines);
  if (changedLines.length) out.push("", "Changed:", ...changedLines);
  if (removedLines.length) out.push("", "Removed:", ...removedLines);
  return out.join("\n");
}
