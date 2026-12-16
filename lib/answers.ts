import { callAnswersGemini } from "./gemini";
import { ModelUnavailable } from "./gemini";
import type { AppLang } from "./i18n";
import type { AnswerInput, AnswerModelOutput } from "./answerSchema";
import { fallbackExtract } from "./rules";
import { CHECKLISTS } from "./topics";
import type { ProjectType, Topic } from "./types";
import { findQuote } from "./verifyQuotes";

export type { AnswerInput } from "./answerSchema";
export type AnswerCaller = (items: AnswerInput[], hint: string, outputLang?: AppLang) => Promise<AnswerModelOutput>;

export interface AnswerResult {
  id: string;
  short: string; // the tidy version that goes into the brief
  also: { topic: Topic; value: string }[]; // other decisions found in the same answer (exact quotes)
}
export interface AnswersOutcome { results: AnswerResult[]; notice?: string }

const MAX_SHORT = 80;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** The model may only shorten. Reject anything that adds numbers or is not shorter or equal in meaning size. */
export function safeShort(typed: string, candidate: string | undefined): string {
  const t = clean(typed);
  const c = clean(candidate ?? "");
  if (!c || c.length > MAX_SHORT) return t;
  const numbers = c.match(/\d[\d,.]*/g) ?? [];
  const lower = t.toLowerCase();
  for (const n of numbers) if (!lower.includes(n.toLowerCase())) return t; // invented number: use the user's own words
  return c;
}

/** Other decisions mentioned in the typed text, verified word for word, one per topic. */
function verifyAlso(typed: string, own: Topic | undefined, also: { topic: Topic; quote: string }[], allowed: Set<Topic>) {
  const out: AnswerResult["also"] = [];
  const seen = new Set<Topic>();
  for (const a of also) {
    if (a.topic === own || a.topic === "other" || !allowed.has(a.topic) || seen.has(a.topic)) continue;
    const hit = findQuote(typed, a.quote);
    if (!hit) continue;
    seen.add(a.topic);
    out.push({ topic: a.topic, value: hit.exact });
  }
  return out;
}

export async function interpretAnswers(
  items: AnswerInput[],
  projectType: ProjectType,
  call: AnswerCaller = callAnswersGemini,
  outputLang: AppLang = "en",
): Promise<AnswersOutcome> {
  const allowed = new Set<Topic>(CHECKLISTS[projectType]);
  let notice: string | undefined;
  let model: AnswerModelOutput | null = null;
  try {
    model = await call(items, projectType, outputLang);
  } catch (e) {
    notice = e instanceof ModelUnavailable && e.reason === "no_key"
      ? "The AI model is not set up, so your answers are used exactly as typed."
      : "The AI model did not respond correctly, so your answers are used exactly as typed.";
  }

  const results = items.map((it): AnswerResult => {
    const m = model?.answers.find((a) => a.id === it.id);
    if (m) {
      return { id: it.id, short: safeShort(it.answer, m.short), also: verifyAlso(it.answer, it.topic, m.also, allowed) };
    }
    // Rules only: keep the typed words, and pick out dates, budgets and similar with simple patterns.
    const found = fallbackExtract(it.answer).map((d) => ({ topic: d.topic, quote: d.quote! }));
    return { id: it.id, short: clean(it.answer), also: verifyAlso(it.answer, it.topic, found, allowed) };
  });
  return { results, notice };
}
