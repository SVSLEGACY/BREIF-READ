import { CHECKLISTS, TOPIC_INFO } from "./topics";
import type { Analysis, Item, ProjectType, Topic } from "./types";

/** Topics that have at least one Confirmed item. */
export function settledTopics(items: Item[]): Set<Topic> {
  const s = new Set<Topic>();
  for (const i of items) if (i.label === "confirmed") s.add(i.topic);
  return s;
}

/** Clarity score. `answered` are topics the user settled by picking a client answer. */
export function computeScore(items: Item[], projectType: ProjectType, answered: Topic[] = []) {
  const settled = settledTopics(items);
  answered.forEach((t) => settled.add(t));
  const checklist = CHECKLISTS[projectType];
  return {
    settled: checklist.filter((t) => settled.has(t)).length,
    total: checklist.length,
    ready: checklist.filter((t) => TOPIC_INFO[t].priority === "High").every((t) => settled.has(t)),
  };
}

export type RiskLevel = "Low" | "Medium" | "High";

/** Simple scope-risk rating with a one-line reason. */
export function computeRisk(a: Analysis, answered: Topic[] = []): { level: RiskLevel; reason: string } {
  const settled = settledTopics(a.items);
  answered.forEach((t) => settled.add(t));
  const open = CHECKLISTS[a.projectType].filter((t) => TOPIC_INFO[t].priority === "High" && !settled.has(t));
  const vague = new Set(a.items.filter((i) => i.label === "unclear" && !i.resolved && i.quote).map((i) => i.quote!.toLowerCase())).size;
  const warnings = a.flags.filter((f) => f.severity === "warning").length;

  let level: RiskLevel = "Low";
  if (open.length >= 3 || (open.length >= 2 && warnings > 0)) level = "High";
  else if (open.length >= 1 || vague >= 2 || warnings > 0) level = "Medium";

  const parts: string[] = [];
  if (open.length) parts.push(`${open.length} key decision${open.length > 1 ? "s" : ""} still open (${open.map((t) => TOPIC_INFO[t].label.toLowerCase()).join(", ")})`);
  if (vague) parts.push(`${vague} vague word${vague > 1 ? "s" : ""}`);
  if (warnings) parts.push(`${warnings} conflicting signal${warnings > 1 ? "s" : ""}`);
  return { level, reason: parts.length ? parts.join("; ") + "." : "The key decisions are settled and nothing conflicts." };
}
