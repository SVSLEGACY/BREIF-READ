import { computeFlags } from "./contradictions";
import { callGemini, ModelUnavailable, type Mode } from "./gemini";
import { detectProjectType, fallbackExtract, scanVague } from "./rules";
import { computeScore } from "./score";
import { CHECKLISTS, PRIORITY_ORDER, TOPIC_INFO } from "./topics";
import type { Analysis, Item, ModelOutput, ProjectType, Question, Topic } from "./types";
import { findQuote } from "./verifyQuotes";

export type ModelCaller = (text: string, hint: string, mode?: Mode) => Promise<ModelOutput>;

export type Draft = Omit<Item, "id">;

/** Verbatim quote check: keeps items whose quote is in `text`, returns how many were dropped. */
export function verifyItems(text: string, items: ModelOutput["items"], origin?: "reply"): { kept: Draft[]; dropped: number } {
  const kept: Draft[] = [];
  let dropped = 0;
  for (const m of items) {
    const hit = findQuote(text, m.quote);
    if (!hit) { dropped++; continue; }
    kept.push({
      topic: m.topic, category: m.category, label: m.label, text: m.text,
      quote: hit.exact, why: m.why, start: hit.start, end: hit.end, source: "model",
      ...(origin ? { origin } : {}),
    });
  }
  return { kept, dropped };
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

  // Vague words: add as Unclear unless the model already flagged the same words.
  for (const v of scanVague(request)) {
    const d = drafts.find((x) => x.label === "unclear" && x.start === v.start && x.end === v.end);
    if (!d) drafts.push(v);
    else if (!d.meanings) d.meanings = v.meanings;
  }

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
    const isDeadline = it.topic === "deadline";
    const isBudget = it.topic === "budget";
    questions.push({
      id: `q${questions.length + 1}`,
      priority: isDeadline || isBudget ? "High" : "Medium",
      question: isDeadline
        ? `You wrote "${it.quote}". What exact date do you need it by?`
        : isBudget
        ? `You wrote "${it.quote}". What amount or range do you have in mind?`
        : `What do you mean by "${it.quote}"?`,
      options: it.meanings,
      itemId: it.id,
      topic: it.topic,
    });
    if (isDeadline || isBudget || it.topic === "design") covered.add(it.topic);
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
