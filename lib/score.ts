import { isUnconfirmedValue, TOPIC_LABELS_BY_LANG, type AppLang } from "./i18n";
import { CHECKLISTS, TOPIC_INFO } from "./topics";
import type { Analysis, Item, Priority, ProjectType, Topic } from "./types";

const TOPIC_WEIGHT: Record<Priority, number> = { High: 2, Medium: 1, Low: 1 };

export interface BriefFieldLike {
  key: string;
  value: string;
}

/** Topics that have at least one Confirmed item. */
export function settledTopics(items: Item[]): Set<Topic> {
  const s = new Set<Topic>();
  for (const i of items) if (i.label === "confirmed") s.add(i.topic);
  return s;
}

/** Merge item-level confirmed topics with user answers and live brief field edits. */
export function effectiveSettledTopics(
  items: Item[],
  answered: Topic[] = [],
  fields?: BriefFieldLike[],
): Set<Topic> {
  const settled = settledTopics(items);
  answered.forEach((t) => settled.add(t));
  if (fields?.length) {
    for (const f of fields) {
      const val = f.value.trim();
      if (val && !isUnconfirmedValue(val)) settled.add(f.key as Topic);
      else settled.delete(f.key as Topic);
    }
  }
  return settled;
}

/** Clarity score. `answered` are topics the user settled by picking a client answer. */
export function computeScore(items: Item[], projectType: ProjectType, answered: Topic[] = [], fields?: BriefFieldLike[]) {
  const settled = effectiveSettledTopics(items, answered, fields);
  const checklist = CHECKLISTS[projectType];
  return {
    settled: checklist.filter((t) => settled.has(t)).length,
    total: checklist.length,
    ready: checklist.filter((t) => TOPIC_INFO[t].priority === "High").every((t) => settled.has(t)),
  };
}

/**
 * Priority-weighted clarity percentage:
 * - Checklist topics: High = 2, Medium/Low = 1 (settled = 100%, unresolved unclear = 35%, missing = 0%).
 * - Extra confirmed topics outside the default checklist (e.g. platform, payments, other) add +1/+1 each.
 */
export function computeClarityPct(
  items: Item[],
  projectType: ProjectType,
  answered: Topic[] = [],
  fields?: BriefFieldLike[],
): number {
  const settled = effectiveSettledTopics(items, answered, fields);
  const unclear = new Set<Topic>(items.filter((i) => i.label === "unclear" && !i.resolved).map((i) => i.topic));
  const checklist = CHECKLISTS[projectType];
  const inChecklist = new Set<Topic>(checklist);

  let earned = 0;
  let total = 0;
  for (const t of checklist) {
    const w = TOPIC_WEIGHT[TOPIC_INFO[t].priority];
    total += w;
    if (settled.has(t)) earned += w;
    else if (unclear.has(t)) earned += w * 0.35;
  }

  for (const t of settled) {
    if (!inChecklist.has(t)) {
      earned += 1;
      total += 1;
    }
  }

  return total > 0 ? Math.min(100, Math.round((earned / total) * 100)) : 0;
}

/**
 * Readiness rule for the status badge ("Ready to send" vs "Not ready yet"):
 * A brief is ready to send when BOTH conditions hold:
 * 1. Every High-priority checklist topic for the project type is settled (no High-priority Missing/open decisions).
 * 2. Priority-weighted clarity percentage is at least 70%.
 */
export function isReadyToSend(
  items: Item[],
  projectType: ProjectType,
  answered: Topic[] = [],
  fields?: BriefFieldLike[],
): boolean {
  const settled = effectiveSettledTopics(items, answered, fields);
  const highReady = CHECKLISTS[projectType]
    .filter((t) => TOPIC_INFO[t].priority === "High")
    .every((t) => settled.has(t));
  if (!highReady) return false;
  return computeClarityPct(items, projectType, answered, fields) >= 70;
}

export type RiskLevel = "Low" | "Medium" | "High";

/** Simple scope-risk rating with a one-line reason. */
export function computeRisk(
  a: Analysis,
  answered: Topic[] = [],
  fields?: BriefFieldLike[],
  lang: AppLang = "en",
): { level: RiskLevel; reason: string } {
  const settled = effectiveSettledTopics(a.items, answered, fields);
  const open = CHECKLISTS[a.projectType].filter((t) => TOPIC_INFO[t].priority === "High" && !settled.has(t));
  const vague = new Set(a.items.filter((i) => i.label === "unclear" && !i.resolved && i.quote).map((i) => i.quote!.toLowerCase())).size;
  const warnings = a.flags.filter((f) => f.severity === "warning").length;

  let level: RiskLevel = "Low";
  if (open.length >= 3 || (open.length >= 2 && warnings > 0)) level = "High";
  else if (open.length >= 1 || vague >= 2 || warnings > 0) level = "Medium";

  const topicName = (t: Topic) => (lang === "en" ? TOPIC_INFO[t].label.toLowerCase() : TOPIC_LABELS_BY_LANG[lang][t]);
  if (lang === "en") {
    const parts: string[] = [];
    if (open.length) parts.push(`${open.length} key decision${open.length > 1 ? "s" : ""} still open (${open.map(topicName).join(", ")})`);
    if (vague) parts.push(`${vague} vague word${vague > 1 ? "s" : ""}`);
    if (warnings) parts.push(`${warnings} conflicting signal${warnings > 1 ? "s" : ""}`);
    return { level, reason: parts.length ? parts.join("; ") + "." : "The key decisions are settled and nothing conflicts." };
  }
  const parts: string[] = [];
  if (open.length) {
    const list = open.map(topicName).join(", ");
    if (lang === "hi") parts.push(`${open.length} मुख्य निर्णय बाकी (${list})`);
    else if (lang === "mr") parts.push(`${open.length} मुख्य निर्णय बाकी (${list})`);
    else if (lang === "ta") parts.push(`${open.length} முக்கிய முடிவுகள் நிலுவையில் (${list})`);
    else parts.push(`${open.length}টি মূল সিদ্ধান্ত বাকি (${list})`);
  }
  if (vague) {
    if (lang === "hi") parts.push(`${vague} अस्पष्ट शब्द`);
    else if (lang === "mr") parts.push(`${vague} अस्पष्ट शब्द`);
    else if (lang === "ta") parts.push(`${vague} தெளிவற்ற சொற்கள்`);
    else parts.push(`${vague}টি অস্পষ্ট শব্দ`);
  }
  if (warnings) {
    if (lang === "hi") parts.push(`${warnings} परस्पर-विरोधी संकेत`);
    else if (lang === "mr") parts.push(`${warnings} परस्परविरोधी संकेत`);
    else if (lang === "ta") parts.push(`${warnings} முரண்பாடுகள்`);
    else parts.push(`${warnings}টি পরস্পরবিরোধী সংকেত`);
  }
  if (parts.length) return { level, reason: parts.join("; ") + "." };
  return {
    level,
    reason:
      lang === "hi"
        ? "सभी मुख्य बातें तय हैं और कोई विरोध नहीं है।"
        : lang === "mr"
        ? "सर्व मुख्य निर्णय ठरले आहेत आणि काहीही विसंगत नाही."
        : lang === "ta"
        ? "முக்கிய முடிவுகள் அனைத்தும் உறுதி செய்யப்பட்டுவிட்டன."
        : "সব মূল সিদ্ধান্ত চূড়ান্ত হয়েছে এবং কোনো অসঙ্গতি নেই।",
  };
}
