import { callGemini, ModelUnavailable } from "./gemini";
import { detectProjectType, fallbackExtract, scanVague } from "./rules";
import { CHECKLISTS, PRIORITY_ORDER, TOPIC_INFO } from "./topics";
import {
  type Analysis, type Item, type ModelOutput, type ProjectType, type Question, type Topic,
} from "./types";
import { findQuote } from "./verifyQuotes";

export type ModelCaller = (request: string, hint: string) => Promise<ModelOutput>;

type Draft = Omit<Item, "id">;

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
    const out = await callModel(request, hint);
    // Verbatim quote check: items whose quote is not in the request are removed.
    for (const m of out.items) {
      const hit = findQuote(request, m.quote);
      if (!hit) { dropped++; continue; }
      drafts.push({
        topic: m.topic, category: m.category, label: m.label, text: m.text,
        quote: hit.exact, why: m.why, start: hit.start, end: hit.end, source: "model",
      });
    }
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
    const dup = drafts.some(
      (d) => d.label === "unclear" && d.start === v.start && d.end === v.end,
    );
    if (!dup) drafts.push(v);
    else {
      const d = drafts.find((x) => x.start === v.start && x.end === v.end && x.label === "unclear");
      if (d && !d.meanings) d.meanings = v.meanings;
    }
  }

  // Missing decisions: every checklist topic with no confirmed item.
  const checklist = CHECKLISTS[projectType];
  const settledTopics = new Set<Topic>();
  const unclearTopics = new Set<Topic>();
  for (const d of drafts) {
    if (d.label === "confirmed") settledTopics.add(d.topic);
    if (d.label === "unclear") unclearTopics.add(d.topic);
  }
  const missingTopics: Topic[] = [];
  for (const t of checklist) {
    if (settledTopics.has(t)) continue;
    if (!unclearTopics.has(t)) {
      drafts.push({
        topic: t, category: "decision", label: "missing", text: TOPIC_INFO[t].label,
        why: "Not stated in the request.", source: "rules",
      });
    }
    missingTopics.push(t);
  }

  // Order: items with positions by start, then missing ones in checklist order.
  const placed = drafts.filter((d) => d.start !== undefined).sort((a, b) => a.start! - b.start!);
  const missing = drafts.filter((d) => d.start === undefined);
  const items: Item[] = [...placed, ...missing].map((d, i) => ({ ...d, id: `i${i + 1}` }));

  // Questions: one per vague word (deduped) and one per unsettled topic.
  const questions: Question[] = [];
  const coveredByVague = new Set<Topic>();
  const seenWords = new Set<string>();
  for (const it of items) {
    if (it.label !== "unclear" || !it.quote) continue;
    const key = it.quote.toLowerCase();
    if (seenWords.has(key)) continue;
    seenWords.add(key);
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
    });
    if (isDeadline || isBudget || it.topic === "design") coveredByVague.add(it.topic);
  }
  for (const t of missingTopics) {
    if (coveredByVague.has(t)) continue;
    const info = TOPIC_INFO[t];
    const it = items.find((x) => x.topic === t && x.label === "missing");
    questions.push({
      id: `q${questions.length + 1}`, priority: info.priority, question: info.question,
      options: info.options, itemId: it?.id,
    });
  }
  questions.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  const finalQs = questions.slice(0, 10).map((q, i) => ({ ...q, id: `q${i + 1}` }));

  const settled = checklist.filter((t) => settledTopics.has(t)).length;
  const highTopics = checklist.filter((t) => TOPIC_INFO[t].priority === "High");
  const ready = highTopics.every((t) => settledTopics.has(t));

  return {
    projectType, items, questions: finalQs,
    score: { settled, total: checklist.length, ready },
    usedFallback, notice, dropped,
  };
}
