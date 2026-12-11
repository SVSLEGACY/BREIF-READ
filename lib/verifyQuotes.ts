/**
 * Verbatim quote check.
 * A quote counts only if it appears in the request word for word. We ignore
 * differences in case, extra whitespace, and curly vs straight quotes/dashes,
 * and return the offsets in the ORIGINAL text so the UI can highlight it.
 */
function normalizeWithMap(text: string) {
  let out = "";
  const map: number[] = [];
  let prevSpace = true; // drops leading whitespace
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (/\s/.test(ch)) {
      if (prevSpace) continue;
      ch = " ";
      prevSpace = true;
    } else {
      prevSpace = false;
    }
    ch = ch.replace(/[\u2018\u2019\u201A]/g, "'").replace(/[\u201C\u201D\u201E]/g, '"').replace(/[\u2013\u2014]/g, "-");
    for (const c of ch.toLowerCase()) {
      out += c;
      map.push(i);
    }
  }
  return { out, map };
}

export interface QuoteMatch { start: number; end: number; exact: string }

export function findQuote(request: string, quote: string): QuoteMatch | null {
  const hay = normalizeWithMap(request);
  // Models often add or drop surrounding punctuation; ignore that at the edges only.
  const edge = /^[\s"'\u201C\u201D\u2018\u2019.,;:!?()\[\]\u2026\-\u2013\u2014]+|[\s"'\u201C\u201D\u2018\u2019.,;:!?()\[\]\u2026\-\u2013\u2014]+$/g;
  const needle = normalizeWithMap(quote.replace(edge, "")).out.trim();
  if (needle.length < 2) return null;
  const idx = hay.out.indexOf(needle);
  if (idx === -1) return null;
  const start = hay.map[idx];
  const end = hay.map[idx + needle.length - 1] + 1;
  return { start, end, exact: request.slice(start, end) };
}
