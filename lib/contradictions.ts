import type { Flag, Item } from "./types";
import { findQuote } from "./verifyQuotes";

const WORD_NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

function numberIn(quote: string): number | null {
  const m = quote.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
  if (!m) return null;
  const v = m[1].toLowerCase();
  return /^\d+$/.test(v) ? Number(v) : WORD_NUM[v] ?? null;
}

/** Largest page count stated in a confirmed "pages" item (for example "5 pages"). */
function pageCount(items: Item[]): number {
  let max = 0;
  for (const i of items) {
    if (i.label !== "confirmed" || i.topic !== "pages" || !i.quote) continue;
    if (!/pages?/i.test(i.quote)) continue;
    const n = numberIn(i.quote);
    if (n && n > max) max = n;
  }
  return max;
}

/** Distinct confirmed features (by quote). */
function featureQuotes(items: Item[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const i of items) {
    if (i.label !== "confirmed" || !i.quote) continue;
    if (i.topic !== "features" && i.category !== "feature") continue;
    const k = i.quote.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(i.quote); }
  }
  return out;
}

function firstMatch(text: string, re: RegExp): string | null {
  const m = text.match(re);
  return m ? m[0] : null;
}

const STYLE_CONFLICTS: [RegExp, RegExp][] = [
  [/\bmodern\b/i, /\b(traditional|classic|vintage|old[- ]school)\b/i],
  [/\b(minimal|minimalist)\b/i, /\b(colou?rful|vibrant)\b/i],
  [/\bsimple\b/i, /\b(advanced|complex|sophisticated|feature[- ]rich)\b/i],
  [/\b(cheap|affordable|low[- ]cost)\b/i, /\b(premium|luxury|high[- ]end)\b/i],
];

const SIMPLE = /\b(simple|basic|minimal|small|sasta|simple)\b/i;
const RUSH = /\b(asap|quickly|quick|urgent|urgently|soon|fast|jaldi|turant)\b/i;
const CHEAP = /\b(cheap|affordable|low[- ]cost|sasta|sasti)\b/i;
const ONE_PAGE = /\b(one|single|1)[- ]page\b/i;

/**
 * Rule-based checks for requests that pull in different directions.
 * Every quote shown is verified to exist in the text; flags never invent facts.
 */
export function computeFlags(text: string, items: Item[]): Flag[] {
  const flags: Flag[] = [];
  const pages = pageCount(items);
  const feats = featureQuotes(items);
  const add = (severity: Flag["severity"], message: string, quotes: (string | null)[]) => {
    const verified: string[] = [];
    for (const q of quotes) {
      if (!q) continue;
      const hit = findQuote(text, q);
      if (hit && !verified.includes(hit.exact)) verified.push(hit.exact);
    }
    flags.push({ id: `f${flags.length + 1}`, severity, message, quotes: verified });
  };

  const simple = firstMatch(text, SIMPLE);
  if (simple && (pages >= 6 || feats.length >= 5)) {
    add("warning",
      `You asked for something "${simple}", but the request also lists ${pages >= 6 ? `${pages} pages` : `${feats.length} features`}. These may not fit together. Ask what "${simple}" means here.`,
      [simple, ...feats.slice(0, 2)]);
  }

  const rush = firstMatch(text, RUSH);
  if (rush && (pages >= 8 || feats.length >= 6)) {
    add("warning",
      `The request needs to be done "${rush}", but the scope looks large (${pages >= 8 ? `${pages} pages` : `${feats.length} features`}). Confirm the date and what can wait.`,
      [rush, ...feats.slice(0, 2)]);
  }

  const cheap = firstMatch(text, CHEAP);
  if (cheap && feats.length >= 4) {
    add("warning",
      `The budget wording ("${cheap}") does not match a request with ${feats.length} features. Agree an amount before starting.`,
      [cheap, ...feats.slice(0, 2)]);
  }

  const onePage = firstMatch(text, ONE_PAGE);
  if (onePage && pages > 1) {
    add("warning", `The request says "${onePage}" but also asks for ${pages} pages. Ask which one is right.`, [onePage, items.find((i) => i.topic === "pages" && i.label === "confirmed" && i.quote && numberIn(i.quote) === pages)?.quote ?? null]);
  }

  for (const [a, b] of STYLE_CONFLICTS) {
    const x = firstMatch(text, a);
    const y = firstMatch(text, b);
    if (x && y) {
      add("warning", `"${x}" and "${y}" pull in different directions. Ask which one matters more.`, [x, y]);
    }
  }

  const dateItem = items.find((i) => i.label === "confirmed" && i.topic === "deadline" && i.quote && /\d/.test(i.quote));
  const vagueTime = firstMatch(text, RUSH);
  if (dateItem && vagueTime) {
    add("info", `You gave a date ("${dateItem.quote}") and also wrote "${vagueTime}". Confirm which one is the real deadline.`, [dateItem.quote!, vagueTime]);
  }

  return flags;
}
