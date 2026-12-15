import { mergeVagueWords, verifyItems, type Draft, type ModelCaller } from "./analyse";
import { computeFlags } from "./contradictions";
import { callGemini, ModelUnavailable } from "./gemini";
import { extractNumberedReply, extractReplyFromText, inRanges, numberedQuestionRanges } from "./rules";
import { computeScore } from "./score";
import { CHECKLISTS, TOPIC_INFO } from "./topics";
import type { Analysis, Item, Topic } from "./types";

/**
 * Answer-merge loop: takes the client's reply, extracts the answers (each with a
 * quote from the REPLY, verified word for word) and updates the analysis.
 * `base` must be the analysis of the ORIGINAL request (before any merge), so
 * running it again with an edited reply always starts from the same place.
 */
export async function mergeReply(
  base: Analysis,
  request: string,
  reply: string,
  callModel: ModelCaller = callGemini,
): Promise<Analysis> {
  let drafts: Draft[] = [];
  let dropped = 0;
  let notice: string | undefined;

  // Our own question text, echoed back in a strict numbered reply, is not client wording.
  const questionRanges = numberedQuestionRanges(reply);
  // The strict numbered lines are read by code first: they are exact, need no model,
  // and must not be lost when the model returns nothing for them.
  const numbered = extractNumberedReply(reply);
  const numberedTopics = new Set<Topic>(numbered.map((d) => d.topic));

  try {
    const out = await callModel(reply, base.projectType, "reply");
    const v = verifyItems(reply, out.items, "reply");
    drafts = [
      ...numbered,
      ...v.kept.filter((d) => !inRanges(d, questionRanges) && !(d.label === "confirmed" && numberedTopics.has(d.topic))),
    ];
    dropped = v.dropped;
  } catch (e) {
    const noKey = e instanceof ModelUnavailable && e.reason === "no_key";
    notice = noKey
      ? "The AI model is not set up, so the reply was read with simple rules only. Some answers may be missed."
      : "The AI model did not respond correctly, so the reply was read with simple rules only. Some answers may be missed.";
    drafts = extractReplyFromText(reply);
  }
  // Vague words in the reply are still vague.
  mergeVagueWords(reply, drafts, "reply", questionRanges);

  const replyItems: Item[] = drafts
    .filter((d) => d.start !== undefined)
    .sort((a, b) => a.start! - b.start!)
    .map((d, i) => ({ ...d, id: `r${i + 1}`, origin: "reply" as const }));

  const checklist = CHECKLISTS[base.projectType];
  const answered = new Set<Topic>(
    replyItems.filter((i) => i.label === "confirmed").map((i) => i.topic),
  );

  // Update the original items: Missing ones that were answered disappear;
  // Unclear ones that were answered are marked resolved.
  const kept: Item[] = [];
  for (const it of base.items) {
    if (answered.has(it.topic) && it.label === "missing") continue;
    if (answered.has(it.topic) && it.label === "unclear") kept.push({ ...it, resolved: true });
    else kept.push({ ...it });
  }
  const items = [...kept, ...replyItems];

  const changes: string[] = [];
  const wasSettled = new Set(base.items.filter((i) => i.label === "confirmed").map((i) => i.topic));
  for (const t of answered) {
    const q = replyItems.find((i) => i.topic === t && i.label === "confirmed")!.quote;
    const name = TOPIC_INFO[t].label;
    changes.push(
      wasSettled.has(t)
        ? `${name}: added "${q}" from the client reply.`
        : checklist.includes(t)
        ? `${name}: now settled with "${q}" (client reply).`
        : `${name}: noted "${q}" (client reply).`,
    );
  }
  if (!answered.size) changes.push("No answers were found in the reply.");

  const questions = base.questions.filter((q) => !(q.topic && answered.has(q.topic)));
  const flags = computeFlags(`${request}\n${reply}`, items);

  return {
    ...base,
    items, questions, flags,
    score: computeScore(items, base.projectType),
    dropped: base.dropped + dropped,
    notice: notice ?? base.notice,
    changes,
  };
}
