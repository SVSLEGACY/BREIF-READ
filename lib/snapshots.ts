import { isUserAnswerNote, TBC, type BriefField } from "./brief";
import { computeClarityPct, computeRisk, type RiskLevel } from "./score";
import type { Analysis, Item, Topic } from "./types";

export const MAX_SNAPSHOTS_PER_DRAFT = 20;

export type SnapshotLabel =
  | "Original request"
  | "Client reply merged"
  | "Answers applied"
  | "Manual edit";

export interface VerifiedSnapshotItem {
  topic: Topic;
  status: "confirmed" | "unclear" | "missing";
  quote?: string;
  answer?: string;
  source: "original" | "reply" | "user";
}

export interface BriefSnapshot {
  id: string;
  timestamp: number;
  label: SnapshotLabel;
  note?: string;
  items: VerifiedSnapshotItem[];
  fields: BriefField[];
  checklist: string;
  outOfScope: string;
  clarityPct: number;
  riskLevel: RiskLevel;
  riskReason: string;
}

export function extractVerifiedItems(analysis: Analysis, fields: BriefField[]): VerifiedSnapshotItem[] {
  const out: VerifiedSnapshotItem[] = analysis.items.map((it: Item) => ({
    topic: it.topic,
    status: it.label,
    ...(it.quote ? { quote: it.quote } : {}),
    source: it.origin === "reply" ? "reply" : "original",
  }));

  for (const f of fields) {
    const val = f.value.trim();
    if (!val || val === TBC) continue;
    if (isUserAnswerNote(f.note) || !out.some((x) => x.topic === f.key && x.status === "confirmed")) {
      out.push({
        topic: f.key as Topic,
        status: "confirmed",
        answer: val,
        source: isUserAnswerNote(f.note) ? "user" : "original",
      });
    }
  }
  return out;
}

export function createBriefSnapshot(params: {
  label: SnapshotLabel;
  note?: string;
  analysis: Analysis;
  fields: BriefField[];
  checklist: string;
  outOfScope: string;
  answeredTopics?: Topic[];
  timestamp?: number;
  id?: string;
}): BriefSnapshot {
  const { label, note, analysis, fields, checklist, outOfScope, answeredTopics = [] } = params;
  const clarityPct = computeClarityPct(analysis.items, analysis.projectType, answeredTopics, fields);
  const risk = computeRisk(analysis, answeredTopics, fields);
  const cleanNote = note?.trim();

  return {
    id: params.id ?? `snap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: params.timestamp ?? Date.now(),
    label,
    ...(cleanNote ? { note: cleanNote.slice(0, 120) } : {}),
    items: extractVerifiedItems(analysis, fields),
    fields: fields.map((f) => ({ ...f })),
    checklist,
    outOfScope,
    clarityPct,
    riskLevel: risk.level,
    riskReason: risk.reason,
  };
}

/**
 * Append a snapshot while enforcing the 20-snapshot cap per draft.
 * Always preserves snapshot[0] ("Original request") so Original vs Latest never breaks.
 */
export function appendBriefSnapshot(existing: BriefSnapshot[], next: BriefSnapshot): BriefSnapshot[] {
  const combined = [...existing, next];
  if (combined.length <= MAX_SNAPSHOTS_PER_DRAFT) return combined;
  return [combined[0], ...combined.slice(-(MAX_SNAPSHOTS_PER_DRAFT - 1))];
}

/** Validate/sanitize stored snapshots defensively (e.g. if localStorage was edited or corrupted). */
export function sanitizeSnapshots(raw: unknown): BriefSnapshot[] {
  if (!Array.isArray(raw)) return [];
  const valid: BriefSnapshot[] = [];
  for (const s of raw) {
    if (!s || typeof s !== "object") continue;
    const obj = s as Partial<BriefSnapshot>;
    if (
      typeof obj.id !== "string" ||
      typeof obj.timestamp !== "number" ||
      typeof obj.label !== "string" ||
      !Array.isArray(obj.fields) ||
      typeof obj.clarityPct !== "number"
    ) {
      continue;
    }
    valid.push({
      id: obj.id,
      timestamp: obj.timestamp,
      label: obj.label as SnapshotLabel,
      ...(typeof obj.note === "string" && obj.note ? { note: obj.note } : {}),
      items: Array.isArray(obj.items) ? obj.items : [],
      fields: obj.fields.filter((f): f is BriefField => Boolean(f && typeof f.key === "string" && typeof f.label === "string" && typeof f.value === "string")),
      checklist: typeof obj.checklist === "string" ? obj.checklist : "",
      outOfScope: typeof obj.outOfScope === "string" ? obj.outOfScope : "",
      clarityPct: obj.clarityPct,
      riskLevel: obj.riskLevel === "Low" || obj.riskLevel === "Medium" || obj.riskLevel === "High" ? obj.riskLevel : "Medium",
      riskReason: typeof obj.riskReason === "string" ? obj.riskReason : "",
    });
  }
  return valid.slice(0, MAX_SNAPSHOTS_PER_DRAFT);
}
