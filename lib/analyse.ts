import { computeFlags } from "./contradictions";
import { callGemini, ModelUnavailable, type Mode } from "./gemini";
import { detectProjectType, fallbackExtract, scanVague } from "./rules";
import { computeScore } from "./score";
import { CHECKLISTS, PRIORITY_ORDER, TOPIC_INFO } from "./topics";
import type { Analysis, Item, ModelOutput, ProjectType, Question, Topic } from "./types";
import { findQuote } from "./verifyQuotes";

export type ModelCaller = (text: string, hint: string, mode?: Mode) => Promise<ModelOutput>;

export type Draft = Omit<Item, "id">;

/** Normalise model-suggested options so "Not sure" is always available once. */
function normalizeOptions(options?: string[]): string[] | undefined {
  if (!options?.length) return undefined;
  const clean = [...new Set(options.map((o) => o.trim()).filter(Boolean))];
  if (!clean.length) return undefined;
  if (!clean.some((o) => o.toLowerCase() === "not sure")) clean.push("Not sure");
  return clean;
}

/** Verbatim quote check: keeps items whose quote is in `text`, returns how many were dropped. */
export function verifyItems(text: string, items: ModelOutput["items"], origin?: "reply"): { kept: Draft[]; dropped: number } {
  const kept: Draft[] = [];
  let dropped = 0;
  for (const m of items) {
    const hit = findQuote(text, m.quote);
    if (!hit) { dropped++; continue; }
    const meanings = m.label === "unclear" ? normalizeOptions(m.options) : undefined;
    kept.push({
      topic: m.topic, category: m.category, label: m.label, text: m.text,
      quote: hit.exact, why: m.why, start: hit.start, end: hit.end, source: "model",
      ...(meanings ? { meanings } : {}),
      ...(origin ? { origin } : {}),
    });
  }
  return { kept, dropped };
}

/** Merge rule-based vague words without duplicating overlapping model Unclear spans. */
export function mergeVagueWords(
  text: string,
  drafts: Draft[],
  origin?: "reply",
  skipRanges: Array<[number, number]> = [],
) {
  for (const v of scanVague(text)) {
    if (v.start !== undefined && v.end !== undefined && skipRanges.some(([a, b]) => v.start! < b && a < v.end!)) continue;
    const overlap = drafts.find(
      (x) =>
        x.label === "unclear" &&
        x.start !== undefined &&
        x.end !== undefined &&
        v.start !== undefined &&
        v.end !== undefined &&
        x.start < v.end &&
        v.start < x.end,
    );
    if (!overlap) {
      drafts.push(origin ? { ...v, origin } : v);
    } else {
      if (!overlap.meanings) overlap.meanings = v.meanings;
      if (!overlap.why) overlap.why = v.why;
    }
  }
}

export async function analyse(
  request: string,
  hint: ProjectType | "auto" = "auto",
  callModel: ModelCaller = callGemini,
): Promise<Analysis> {
  let usedFallback = false;
  let notice: string | undefined;
  let dropped = 0;
  let drafts: Draft[] = [];
  let projectType: ProjectType = hint === "auto" ? detectProjectType(request) : hint;

  try {
    const out = await callModel(request, hint, "request");
    const v = verifyItems(request, out.items);
    drafts = v.kept;
    dropped = v.dropped;
    if (hint === "auto") projectType = out.projectType !== "other" ? out.projectType : detectProjectType(request);
  } catch (e) {
    usedFallback = true;
    const noKey = e instanceof ModelUnavailable && e.reason === "no_key";
    notice = noKey
      ? "The AI model is not set up, so this is a rules-based review only. Some confirmed details may be missing."
      : "The AI model did not respond correctly, so this is a rules-based review only. Some confirmed details may be missing.";
    drafts = fallbackExtract(request);
  }

  // Vague words: add as Unclear unless the model already flagged an overlapping span.
  mergeVagueWords(request, drafts);

  // Missing decisions: every checklist topic with no confirmed item.
  const checklist = CHECKLISTS[projectType];
  const settledTopics = new Set<Topic>();
  const unclearTopics = new Set<Topic>();
  for (const d of drafts) {
    if (d.label === "confirmed") settledTopics.add(d.topic);
    if (d.label === "unclear") unclearTopics.add(d.topic);
  }
  const unsettled: Topic[] = [];
  for (const t of checklist) {
    if (settledTopics.has(t)) continue;
    if (!unclearTopics.has(t)) {
      drafts.push({
        topic: t, category: "decision", label: "missing", text: TOPIC_INFO[t].label,
        why: "Not stated in the request.", source: "rules",
      });
    }
    unsettled.push(t);
  }

  // Order: items with positions by start, then Missing ones in checklist order.
  const placed = drafts.filter((d) => d.start !== undefined).sort((a, b) => a.start! - b.start!);
  const missing = drafts.filter((d) => d.start === undefined);
  const items: Item[] = [...placed, ...missing].map((d, i) => ({ ...d, id: `i${i + 1}` }));

  const questions = buildQuestions(items, unsettled);
  const flags = computeFlags(request, items);

  return {
    projectType, items, questions, flags,
    score: computeScore(items, projectType),
    usedFallback, notice, dropped,
  };
}

const UNCLEAR_COVERS = new Set<Topic>([
  "deadline", "budget", "design", "pages", "revisions", "content", "hosting", "platform", "done", "payments",
]);

function unclearQuestion(it: Item): string {
  const q = it.quote!;
  switch (it.topic) {
    case "deadline": return `You wrote "${q}". What exact date do you need it by?`;
    case "budget": return `You wrote "${q}". What amount or range do you have in mind?`;
    case "pages": return `You wrote "${q}". Which exact pages or sections do you need?`;
    case "revisions": return `You wrote "${q}". How many rounds of changes should be included?`;
    case "content": return `You wrote "${q}". Who will provide the text, photos and logo, and by when?`;
    default: return `What do you mean by "${q}"?`;
  }
}

/** One question per distinct vague word, and one per unsettled topic. Max 10, High first. */
function buildQuestions(items: Item[], unsettled: Topic[]): Question[] {
  const questions: Question[] = [];
  const covered = new Set<Topic>();
  const seen = new Set<string>();
  for (const it of items) {
    if (it.label !== "unclear" || !it.quote) continue;
    const key = it.quote.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const isHigh = it.topic === "deadline" || it.topic === "budget";
    const options = it.meanings?.length ? it.meanings : TOPIC_INFO[it.topic]?.options;
    questions.push({
      id: `q${questions.length + 1}`,
      priority: isHigh ? "High" : "Medium",
      question: unclearQuestion(it),
      options,
      itemId: it.id,
      topic: it.topic,
    });
    if (UNCLEAR_COVERS.has(it.topic)) covered.add(it.topic);
  }
  for (const t of unsettled) {
    if (covered.has(t)) continue;
    const info = TOPIC_INFO[t];
    const it = items.find((x) => x.topic === t && x.label === "missing");
    questions.push({ id: `q${questions.length + 1}`, priority: info.priority, question: info.question, options: info.options, itemId: it?.id, topic: t });
  }
  questions.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  return questions.slice(0, 10).map((q, i) => ({ ...q, id: `q${i + 1}` }));
}
