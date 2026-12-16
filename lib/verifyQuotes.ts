/**
 * Verbatim quote check with full Unicode combining-character safety.
 * A quote counts only if it appears in the request word for word. We ignore
 * differences in case, extra whitespace, curly vs straight quotes/dashes,
 * and NFC vs NFD Unicode composition, and return UTF-16 offsets in the ORIGINAL
 * text that never slice mid-combining-mark or mid-surrogate-pair.
 */
function graphemeSpans(text: string): Array<[number, number]> {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    const out: Array<[number, number]> = [];
    for (const part of seg.segment(text)) {
      const start = part.index;
      const end = start + part.segment.length;
      out.push([start, end]);
    }
    return out;
  }
  const spans: Array<[number, number]> = [];
  let i = 0;
  while (i < text.length) {
    const cp = text.codePointAt(i) ?? 0;
    let end = i + (cp > 0xffff ? 2 : 1);
    while (end < text.length) {
      const nextCp = text.codePointAt(end) ?? 0;
      const nextStr = text.slice(end, end + (nextCp > 0xffff ? 2 : 1));
      if (!/\p{M}/u.test(nextStr)) break;
      end += nextStr.length;
    }
    spans.push([i, end]);
    i = end;
  }
  return spans;
}

function normalizeWithMap(text: string) {
  let out = "";
  const mapStart: number[] = [];
  const mapEnd: number[] = [];
  let prevSpace = true; // drops leading whitespace
  for (const [start, end] of graphemeSpans(text)) {
    const raw = text.slice(start, end);
    if (/^\s+$/.test(raw)) {
      if (prevSpace) continue;
      out += " ";
      mapStart.push(start);
      mapEnd.push(end);
      prevSpace = true;
      continue;
    }
    prevSpace = false;
    const folded = raw
      .normalize("NFC")
      .replace(/[\u2018\u2019\u201A]/g, "'")
      .replace(/[\u201C\u201D\u201E]/g, '"')
      .replace(/[\u2013\u2014]/g, "-")
      .toLowerCase();
    for (let k = 0; k < folded.length; k++) {
      out += folded[k];
      mapStart.push(start);
      mapEnd.push(end);
    }
  }
  return { out, mapStart, mapEnd };
}

export interface QuoteMatch { start: number; end: number; exact: string }

export function findQuote(request: string, quote: string): QuoteMatch | null {
  const hay = normalizeWithMap(request);
  // Models often add or drop surrounding punctuation; ignore that at the edges only (never touch combining marks).
  const edge = /^[\s"'\u201C\u201D\u2018\u2019.,;:!?()\[\]\u2026\-\u2013\u2014\u0964\u0965]+|[\s"'\u201C\u201D\u2018\u2019.,;:!?()\[\]\u2026\-\u2013\u2014\u0964\u0965]+$/g;
  const needle = normalizeWithMap(quote.replace(edge, "")).out.trim();
  if (needle.length < 2) return null;
  const idx = hay.out.indexOf(needle);
  if (idx === -1) return null;
  const start = hay.mapStart[idx];
  const end = hay.mapEnd[idx + needle.length - 1];
  return { start, end, exact: request.slice(start, end) };
}
