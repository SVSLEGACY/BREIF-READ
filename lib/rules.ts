import { TOPIC_INFO } from "./topics";
import type { Item, ProjectType, Topic } from "./types";

/** Starter list of vague words. Each one is flagged as Unclear with a quote. */
interface VagueWord { re: RegExp; topic: Topic; why: string; meanings: string[] }

export const VAGUE_WORDS: VagueWord[] = [
  { re: /\bmodern\b/gi, topic: "design", why: "'Modern' means different things to different people.", meanings: ["Clean and minimal", "Bold and colourful", "Like a specific site I will share", "Not sure"] },
  { re: /\bsimple\b/gi, topic: "features", why: "'Simple' does not say how many pages or features are expected.", meanings: ["One page", "A few pages, no logins", "Few features but polished", "Not sure"] },
  { re: /\bclean\b/gi, topic: "design", why: "'Clean' is a style opinion, not a requirement.", meanings: ["Lots of white space", "Few colours", "Minimal text", "Not sure"] },
  { re: /\b(quickly|quick|fast)\b/gi, topic: "deadline", why: "No date is given, so the speed is open to interpretation.", meanings: ["Within a week", "Within a month", "A fixed date I will share", "Not sure"] },
  { re: /\bASAP\b/gi, topic: "deadline", why: "'ASAP' is not a date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /\b(soon|urgent|urgently)\b/gi, topic: "deadline", why: "No date is given.", meanings: ["Within a week", "Within a month", "A fixed date I will share", "Not sure"] },
  { re: /\b(nice|good|great|beautiful|attractive)\b/gi, topic: "design", why: "This is an opinion, not a measurable requirement.", meanings: ["Similar to a site I will share", "Follows my brand colours", "Designer's choice", "Not sure"] },
  { re: /\bprofessional\b/gi, topic: "design", why: "'Professional' depends on the industry and taste.", meanings: ["Corporate look", "Friendly but polished", "Like a specific competitor", "Not sure"] },
  { re: /\buser-friendly\b/gi, topic: "features", why: "'User-friendly' is not testable without a goal.", meanings: ["Works well on phones", "Easy for older users", "Few clicks to finish a task", "Not sure"] },
  { re: /\b(flexible|cheap|affordable|low[- ]cost)\b/gi, topic: "budget", why: "No amount is given.", meanings: ["A fixed amount I will share", "A range I will share", "Pay per phase", "Not sure"] },
  { re: /\b(basic|minimal)\b/gi, topic: "features", why: "'Basic' does not say which features are included.", meanings: ["Only the listed features", "Core features only", "Not sure"] },
  { re: /\b(cool|awesome|stylish|sleek|trendy|aesthetic|stunning|unique)\b/gi, topic: "design", why: "This is a subjective style opinion, not a clear visual spec.", meanings: ["Dark and sleek", "Clean and minimal", "Bold and colourful", "Like a site I will share", "Not sure"] },
  { re: /\b(multiple|several|many|lots of|various)\b/gi, topic: "features", why: "Does not specify how many or which exact items are needed.", meanings: ["2-3 key items", "4-6 items", "I will list each one", "Not sure"] },
  { re: /\banimations?\b/gi, topic: "design", why: "Does not specify how many animations or how complex they should be.", meanings: ["Subtle hover & fade effects", "Scroll animations", "Custom interactive motion", "Not sure"] },
  { re: /\b(best|top[- ]notch|world[- ]class)\b/gi, topic: "design", why: "Quality is subjective unless tied to examples or clear criteria.", meanings: ["Match a reference site", "Polished standard UI", "Not sure"] },
  // Hinglish (Hindi written in English letters) and Devanagari
  { re: /\b(jaldi|jldi|turant|fatafat)\b/gi, topic: "deadline", why: "'Jaldi' (quickly) is not a date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /\b(achha|accha|acha|badhiya|mast|zabardast)\b/gi, topic: "design", why: "This is an opinion about quality, not a measurable requirement.", meanings: ["Similar to a site I will share", "Follows my brand colours", "Designer's choice", "Not sure"] },
  { re: /\b(sasta|sasti)\b/gi, topic: "budget", why: "'Sasta' (cheap) does not give an amount.", meanings: ["A fixed amount I will share", "A range I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(जल्दी|जल्द|तुरंत)(?![\p{L}\p{M}])/gu, topic: "deadline", why: "Quickly is not a date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(सस्ता|सस्ती)(?![\p{L}\p{M}])/gu, topic: "budget", why: "Cheap does not give an amount.", meanings: ["A fixed amount I will share", "A range I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(अच्छा|बढ़िया)(?![\p{L}\p{M}])/gu, topic: "design", why: "This is an opinion, not a requirement.", meanings: ["Similar to a site I will share", "Designer's choice", "Not sure"] },
  { re: /\b(etc\.?|and so on|and more)\b/gi, topic: "features", why: "The list is open-ended, so scope is unclear.", meanings: ["Only what is listed", "More items I will list", "Not sure"] },
];

/** Scan the request for vague words and return Unclear items with quotes. */
export function scanVague(text: string): Omit<Item, "id">[] {
  const found: Omit<Item, "id">[] = [];
  for (const v of VAGUE_WORDS) {
    v.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = v.re.exec(text)) !== null) {
      found.push({
        topic: v.topic, category: "decision", label: "unclear",
        text: `Vague wording: "${m[0]}"`, quote: text.slice(m.index, m.index + m[0].length),
        why: v.why, meanings: v.meanings, start: m.index, end: m.index + m[0].length,
        source: "rules",
      });
    }
  }
  return found;
}

export function detectProjectType(text: string): ProjectType {
  if (/\b(online store|e-?commerce|webshop|web shop|shopify|sell(ing)? (my )?(products|items) online|online shop)\b/i.test(text)) return "ecommerce";
  if (/\b(portfolio|personal (web)?site|resume site|cv site)\b/i.test(text)) return "portfolio";
  if (/\b(website|web site|landing page|web page|webpage)\b/i.test(text)) return "website";
  if (/\b(mobile app|android app|ios app|app)\b/i.test(text)) return "app";
  if (/\b(logo|branding|brand identity|poster|flyer|banner)\b/i.test(text)) return "design";
  if (/\b(video|reel|animation|edit(ing)?)\b/i.test(text)) return "video";
  return "other";
}

const MONTH = "(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)";
const FEATURE_WORDS = /\b(online ordering|payments?|checkout|cart|login|sign[- ]?up|blog|contact form|gallery|booking|appointment|search|chat|newsletter|dashboard|admin panel|class timings?)\b/gi;

/** Very small extractor used only when the AI model is unavailable. */
export function fallbackExtract(text: string): Omit<Item, "id">[] {
  const out: Omit<Item, "id">[] = [];
  const add = (re: RegExp, topic: Topic, category: Item["category"], label: string) => {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      out.push({
        topic, category, label: "confirmed", text: `${label}: ${m[0]}`, quote: m[0],
        why: "Found by simple pattern matching.", start: m.index, end: m.index + m[0].length, source: "rules",
      });
      if (!re.global) break;
    }
  };
  add(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]*pages?\b/gi, "pages", "deliverable", "Page count");
  add(new RegExp(`\\b(\\d{1,2}(st|nd|rd|th)?\\s+(of\\s+)?${MONTH}(\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(st|nd|rd|th)?(,?\\s+\\d{4})?)\\b`, "gi"), "deadline", "date", "Date");
  add(/\b(within|in)\s+\d+\s+(days?|weeks?|months?)\b/gi, "deadline", "date", "Timeframe");
  add(/(₹|\b(?:rs\.?|inr|usd|eur)|\$|€)\s?\d[\d,]*(\.\d+)?\s?k?|\b\d[\d,]*\s?(rupees|dollars|usd|inr)\b/gi, "budget", "constraint", "Budget");
  add(FEATURE_WORDS, "features", "feature", "Feature");
  add(/\b(i|we)\s*(will|'ll|can)?\s*(provide|send|share|give)\s+(you\s+)?(the\s+)?(content|text|photos|images|logo|copy)\b/gi, "content", "responsibility", "Content owner");
  add(/\b(domain|hosting)\b/gi, "hosting", "constraint", "Hosting");
  add(/\b(kal|parso|aaj)\s+tak\b/gi, "deadline", "date", "Timeframe");
  add(/\b(is|agle)\s+(hafte|mahine)\b/gi, "deadline", "date", "Timeframe");
  add(/\b\d+(\.\d+)?\s?(k|hazaar|lakh|lac)\b/gi, "budget", "constraint", "Budget");
  add(/\b(upi|razorpay|stripe|paypal|cash on delivery|cod|net banking|credit card|debit card|card payments?)\b/gi, "payments", "feature", "Payment method");
  add(/\b\d+\+?\s*(products|items|skus)\b/gi, "products", "deliverable", "Catalogue size");
  add(/\b(\d+|one|two|three|four|five)\s+(rounds?\s+of\s+(changes?|revisions?)|revisions?)\b/gi, "revisions", "constraint", "Revisions");

  return out;
}

const REPLY_TOPIC_RULES: [Topic, RegExp][] = [
  ["payments", /\b(payments?|payment methods?|upi|cards?)\b/i],
  ["products", /\b(products?|catalogue|catalog|skus?)\b/i],
  ["deliverables", /\b(deliverables?|final files?|formats?)\b/i],
  ["done", /\b(definition of done|finished|accepted|sign[- ]?off)\b/i],
  ["revisions", /\b(revisions?|rounds? of changes?)\b/i],
  ["hosting", /\b(hosting|domain|server)\b/i],
  ["platform", /\b(platform|where .* runs?|published|android|iphone)\b/i],
  ["content", /\b(content|photos?|logo|text, photos)\b/i],
  ["design", /\b(look and style|style|look|design|theme|aesthetic)\b/i],
  ["pages", /\b(pages?|sections?)\b/i],
  ["features", /\b(features?|functions?|must it (be able to )?do)\b/i],
  ["deadline", /\b(deadline|exact date|when|timeline|fixed)\b/i],
  ["budget", /\b(budget|amount|range|cost|price)\b/i],
  ["audience", /\b(audience|main users|customers)\b/i],
];

function topicForPrompt(promptPart: string): Topic | null {
  const lower = promptPart.toLowerCase();
  for (const [topic, info] of Object.entries(TOPIC_INFO) as [Topic, { label: string; question: string }][]) {
    if (topic === "other") continue;
    if (lower === info.label.toLowerCase() || lower === info.question.toLowerCase().replace(/[?:]+$/, "")) return topic;
  }
  for (const [topic, re] of REPLY_TOPIC_RULES) {
    if (re.test(promptPart)) return topic;
  }
  return null;
}

/** Deterministic parser for numbered clarification replies ("1. Style: Minimal") plus regex fallback. */
/**
 * Deterministic reader for the strict numbered reply produced by the /clarify page
 * ("1. <question>: <answer>"). Every answer is a verbatim slice of the reply, so it
 * needs no model and can always be trusted by the quote check.
 */
export function extractNumberedReply(reply: string): Omit<Item, "id">[] {
  const out: Omit<Item, "id">[] = [];
  const seen = new Set<string>();
  const lines = reply.split(/\r?\n/);
  let offset = 0;

  for (const rawLine of lines) {
    const lineLen = rawLine.length;
    const m = rawLine.match(/^\s*\d+[.)]\s*(.+?)\s*:\s*(.+?)\s*$/);
    if (m) {
      const topic = topicForPrompt(m[1]);
      const ans = m[2].trim();
      // "Not sure" and promise-only chips ("A fixed amount I will share") settle nothing yet.
      const skip = /^(not sure|no idea|unsure|n\/a|skip|skipped|-+)$/i.test(ans) || /\bI will (share|list)\b/i.test(ans);
      const vagueOnly = scanVague(ans).some((v) => v.quote!.trim().toLowerCase() === ans.toLowerCase());
      if (topic && ans.length >= 2 && !skip && !vagueOnly) {
        const colonIdx = rawLine.indexOf(":", rawLine.indexOf(m[1]) + m[1].length);
        const relStart = rawLine.indexOf(ans, colonIdx + 1);
        if (relStart >= 0) {
          const start = offset + relStart;
          const end = start + ans.length;
          const key = `${topic}:${start}:${end}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({
              topic,
              category: topic === "deadline" ? "date" : topic === "pages" || topic === "products" || topic === "deliverables" ? "deliverable" : topic === "features" || topic === "payments" ? "feature" : "decision",
              label: "confirmed",
              text: `${TOPIC_INFO[topic].label}: ${ans.slice(0, 80)}`,
              quote: reply.slice(start, end),
              why: "Matched numbered clarification reply.",
              start,
              end,
              source: "rules",
              origin: "reply",
            });
          }
        }
      }
    }
    offset += lineLen + (reply[offset + lineLen] === "\r" ? 2 : 1);
  }
  return out;
}

/**
 * Character ranges of the echoed question text in a strict numbered reply
 * ("1. You wrote "ASAP". What date?:"). That text is ours, not the client's words,
 * so it must never be scanned for vague words or matched as an answer.
 */
export function numberedQuestionRanges(reply: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  let offset = 0;
  for (const rawLine of reply.split(/\r?\n/)) {
    const m = rawLine.match(/^\s*\d+[.)]\s*(.+?)\s*:\s*(.+?)\s*$/);
    if (m) {
      const colonIdx = rawLine.indexOf(":", rawLine.indexOf(m[1]) + m[1].length);
      if (colonIdx > 0) ranges.push([offset, offset + colonIdx + 1]);
    }
    offset += rawLine.length + (reply[offset + rawLine.length] === "\r" ? 2 : 1);
  }
  return ranges;
}

export function inRanges(
  d: { start?: number; end?: number },
  ranges: Array<[number, number]>,
): boolean {
  if (d.start === undefined || d.end === undefined) return false;
  return ranges.some(([a, b]) => d.start! < b && a < d.end!);
}

export function extractReplyFromText(reply: string): Omit<Item, "id">[] {
  const out = extractNumberedReply(reply);
  const seen = new Set(out.map((d) => `${d.topic}:${d.start}:${d.end}`));
  const questionRanges = numberedQuestionRanges(reply);
  for (const d of fallbackExtract(reply)) {
    if (inRanges(d, questionRanges)) continue;
    const key = `${d.topic}:${d.start}:${d.end}`;
    const alreadyTopic = out.some((x) => x.topic === d.topic && x.start! <= d.end! && d.start! <= x.end!);
    if (!seen.has(key) && !alreadyTopic) {
      seen.add(key);
      out.push({ ...d, origin: "reply" });
    }
  }
  return out;
}
