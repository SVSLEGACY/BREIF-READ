import type { AppLang } from "./i18n";
import type { Flag, Item } from "./types";
import { findQuote } from "./verifyQuotes";

const WORD_NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  तीन: 3, चार: 4, पाच: 5, पाँच: 5, पांच: 5, सहा: 6, सात: 7, आठ: 8, दहा: 10, दस: 10,
  மூன்று: 3, நான்கு: 4, ஐந்து: 5, ஆறு: 6, எட்டு: 8, பத்து: 10,
  তিন: 3, চার: 4, পাঁচ: 5, ছয়: 6, আট: 8, দশ: 10,
};

function normalizeDigits(s: string): string {
  return s
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    .replace(/[\u0BE6-\u0BEF]/g, (ch) => String(ch.charCodeAt(0) - 0x0BE6))
    .replace(/[\u09E6-\u09EF]/g, (ch) => String(ch.charCodeAt(0) - 0x09E6));
}

function numberIn(quote: string): number | null {
  const norm = normalizeDigits(quote);
  const m = norm.match(/(?<![\p{L}\p{M}])(\d+|one|two|three|four|five|six|seven|eight|nine|ten|तीन|चार|पाच|पाँच|पांच|सहा|सात|आठ|दहा|दस|மூன்று|நான்கு|ஐந்து|ஆறு|எட்டு|பத்து|তিন|চার|পাঁচ|ছয়|আট|দশ)(?![\p{L}\p{M}])/iu);
  if (!m) return null;
  const v = m[1].toLowerCase();
  return /^\d+$/.test(v) ? Number(v) : WORD_NUM[v] ?? null;
}

const PAGE_WORD_RE = /(?<![\p{L}\p{M}])(pages?|पृष्ठे|पृष्ठ|पाने|पानांची|पेजेस|पेज|பக்கம்|பக்கங்கள்|பக்க|பேஜ்|পৃষ্ঠা|পৃষ্ঠার|পাতা|পেজ)(?![\p{L}\p{M}])/iu;

/** Largest page count stated in a confirmed "pages" item (for example "5 pages" or "८ पाने"). */
function pageCount(items: Item[]): number {
  let max = 0;
  for (const i of items) {
    if (i.label !== "confirmed" || i.topic !== "pages" || !i.quote) continue;
    if (!PAGE_WORD_RE.test(i.quote)) continue;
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
  [/\b(dark mode|dark theme)\b/i, /\b(pastel|white background|bright light)\b/i],
  [/\b(minimal|simple)\b/i, /\b(heavy animations?|3d effects?|custom animations?)\b/i],
];

const SIMPLE = /\b(simple|basic|minimal|small|sadhi|sadhe|sadha|sohoj|shohoj|sadharan|elimaiya)\b|(?<![\p{L}\p{M}])(साधी|साधे|साधा|सोपी|सिंपल|सरल|साधारण|எளிமையான|சிம்பிள்|সহজ|সাধারণ|সিম্পল)(?![\p{L}\p{M}])/iu;
const RUSH = /\b(asap|quickly|quick|urgent|urgently|soon|fast|jaldi|jldi|turant|lavkar|seekiram|udane|taratari|immediately)\b|(?<![\p{L}\p{M}])(जल्दी|तुरंत|लवकर|तात्काळ|சீக்கிரம்|உடனே|তাড়াতাড়ি|দ্রুত|জরুরি)(?![\p{L}\p{M}])/iu;
const CHEAP = /\b(cheap|affordable|low[- ]cost|sasta|sasti|swast|swasta|malivu|sosta)\b|(?<![\p{L}\p{M}])(सस्ता|सस्ती|स्वस्त|मலிவான|மலிவு|সস্তা)(?![\p{L}\p{M}])/iu;
const ONE_PAGE = /\b(one|single|1)[- ]page\b/i;
const UNLIMITED = /\b(unlimited|endless)\b|(?<![\p{L}\p{M}])(अमर्याद|अनलिमिटेड)(?![\p{L}\p{M}])/iu;
const REVISION_WORD = /\b(revisions?|changes?|edits?|iterations?)\b|(?<![\p{L}\p{M}])(टप्पे|राउंड|बदलाव|சுற்று|রাউন্ড)(?![\p{L}\p{M}])/iu;
const COMPLEX_SCOPE = /\b(mobile app|android app|ios app|e-?commerce|online store|saas|admin panel|payment gateway|multi[- ]?vendor|order tracking)\b/i;

function localizeFlagMsg(lang: AppLang, kind: "simple" | "rush" | "cheap" | "unlimited" | "onePage" | "style" | "dateRush", a: string, b: string | number): string {
  if (lang === "hi") {
    switch (kind) {
      case "simple": return `आपने "${a}" लिखा है, लेकिन साथ में ${b} भी मांगे हैं। दोनों एक साथ फिट न हों — स्पष्ट करें।`;
      case "rush": return `"${a}" की मांग है, लेकिन काम बड़ा दिख रहा है (${b})। तय तारीख पक्की करें।`;
      case "cheap": return `बजट शब्द ("${a}") और काम का आकार (${b}) मेल नहीं खाते। शुरू करने से पहले राशि तय करें।`;
      case "unlimited": return `"${a}" ${b} से अनंत बदलाव का जोखिम है। राउंड की सीमा (जैसे 2 या 3) तय करें।`;
      case "onePage": return `संदेश में "${a}" भी है और ${b} पेज भी। सही संख्या स्पष्ट करें।`;
      case "style": return `"${a}" और "${b}" अलग-अलग दिशा में जाते हैं। कौन-सा ज़्यादा ज़रूरी है पूछें।`;
      case "dateRush": return `आपने तारीख ("${a}") दी है और साथ में "${b}" भी लिखा है। असली डेडलाइन पक्की करें।`;
    }
  }
  if (lang === "mr") {
    switch (kind) {
      case "simple": return `तुम्ही "${a}" लिहिले आहे, पण सोबत ${b} देखील मागितले आहेत. दोन्ही नीट बसतील का ते स्पष्ट करा.`;
      case "rush": return `"${a}" हवे आहे, पण कामाचा आवाका मोठा (${b}) आहे. नेमकी तारीख नक्की करा.`;
      case "cheap": return `बजेट शब्द ("${a}") आणि कामाचे प्रमाण (${b}) जुळत नाहीत. सुरू करण्यापूर्वी रक्कम ठरवा.`;
      case "unlimited": return `"${a}" ${b} मुळे अमर्याद बदलांचा धोका आहे. बदलांचे टप्पे (उदा. 2 किंवा 3) ठरवा.`;
      case "onePage": return `विनंतीत "${a}" आणि ${b} पाने दोन्ही आहेत. नेमके काय हवे ते विचारा.`;
      case "style": return `"${a}" आणि "${b}" परस्परविरोधी वाटतात. यापैकी काय महत्त्वाचे ते विचारा.`;
      case "dateRush": return `तारीख ("${a}") दिली आहे आणि "${b}" असेही लिहिले आहे. खरी अंतिम तारीख नक्की करा.`;
    }
  }
  if (lang === "ta") {
    switch (kind) {
      case "simple": return `"${a}" என்று குறிப்பிட்டு, ${b} தேவைப்படுவதாகவும் உள்ளதால் எது சரியானது எனத் தெளிவுபடுத்துங்கள்.`;
      case "rush": return `"${a}" எனக் கேட்கப்பட்டுள்ளது, ஆனால் வேலை பெரியது (${b}). சரியான தேதியை உறுதி செய்யுங்கள்.`;
      case "cheap": return `பட்ஜெட் சொல் ("${a}") மற்றும் வேலை அளவு (${b}) பொருந்தவில்லை. தொடங்கும் முன் தொகையை உறுதி செய்யுங்கள்.`;
      case "unlimited": return `"${a}" ${b} வரம்பற்ற திருத்த அபாயத்தை உருவாக்கும். 2 அல்லது 3 சுற்றுகளாக வரையறுக்கவும்.`;
      case "onePage": return `"${a}" மற்றும் ${b} பக்கங்கள் இரண்டும் உள்ளன. எது சரி எனக் கேளுங்கள்.`;
      case "style": return `"${a}" மற்றும் "${b}" வேறுபட்ட திசையில் செல்கின்றன. எது முக்கியம் எனக் கேளுங்கள்.`;
      case "dateRush": return `தேதி ("${a}") மற்றும் "${b}" இரண்டும் உள்ளன. உண்மையான இறுதி தேதியை உறுதி செய்யுங்கள்.`;
    }
  }
  if (lang === "bn") {
    switch (kind) {
      case "simple": return `আপনি "${a}" বলেছেন, কিন্তু ${b}-ও চেয়েছেন। দুটো একসাথে সম্ভব কি না স্পষ্ট করুন।`;
      case "rush": return `"${a}" চাওয়া হয়েছে, তবে কাজের পরিধি বড় (${b})। নির্দিষ্ট তারিখ নিশ্চিত করুন।`;
      case "cheap": return `বাজেটের কথা ("${a}") এবং কাজের পরিধি (${b}) মিলছে না। শুরু করার আগে বাজেট চূড়ান্ত করুন।`;
      case "unlimited": return `"${a}" ${b} সীমাহীন পরিবর্তনের ঝুঁকি তৈরি করে। নির্দিষ্ট রাউন্ড (যেমন ২ বা ৩) নির্ধারণ করুন।`;
      case "onePage": return `বার্তায় "${a}" এবং ${b} পৃষ্ঠা দুটোই আছে। কোনটি সঠিক জিজ্ঞাসা করুন।`;
      case "style": return `"${a}" এবং "${b}" পরস্পরবিরোধী মনে হচ্ছে। কোনটি বেশি জরুরি জিজ্ঞাসা করুন।`;
      case "dateRush": return `তারিখ ("${a}") এবং "${b}" দুটোই লেখা আছে। প্রকৃত শেষ তারিখ নিশ্চিত করুন।`;
    }
  }
  switch (kind) {
    case "simple": return `You asked for something "${a}", but the request also lists ${b}. These may not fit together. Ask what "${a}" means here.`;
    case "rush": return `The request needs to be done "${a}", but the scope looks large (${b}). Confirm the date and what can wait.`;
    case "cheap": return `The budget wording ("${a}") does not match a request with ${b}. Agree an amount before starting.`;
    case "unlimited": return `The request asks for "${a}" ${b}, which creates unbounded rework risk. Cap revisions (for example 2 or 3 rounds).`;
    case "onePage": return `The request says "${a}" but also asks for ${b} pages. Ask which one is right.`;
    case "style": return `"${a}" and "${b}" pull in different directions. Ask which one matters more.`;
    case "dateRush": return `You gave a date ("${a}") and also wrote "${b}". Confirm which one is the real deadline.`;
  }
}

/**
 * Rule-based checks for requests that pull in different directions.
 * Every quote shown is verified to exist in the text; flags never invent facts.
 */
export function computeFlags(text: string, items: Item[], lang: AppLang = "en"): Flag[] {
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
    const detail = pages >= 6 ? `${pages} pages` : `${feats.length} features`;
    add("warning", localizeFlagMsg(lang, "simple", simple, detail), [simple, ...feats.slice(0, 2)]);
  }

  const rush = firstMatch(text, RUSH);
  if (rush && (pages >= 8 || feats.length >= 6)) {
    const detail = pages >= 8 ? `${pages} pages` : `${feats.length} features`;
    add("warning", localizeFlagMsg(lang, "rush", rush, detail), [rush, ...feats.slice(0, 2)]);
  }

  const cheap = firstMatch(text, CHEAP);
  const complexMatch = firstMatch(text, COMPLEX_SCOPE);
  if (cheap && (pages >= 5 || feats.length >= 3 || complexMatch)) {
    const detail = pages >= 5 ? `${pages} pages` : feats.length >= 3 ? `${feats.length} features` : complexMatch!;
    add("warning", localizeFlagMsg(lang, "cheap", cheap, detail), [cheap, complexMatch, ...feats.slice(0, 2)]);
  }
  if (cheap && rush) {
    add("warning", localizeFlagMsg(lang, "rush", rush, cheap), [cheap, rush]);
  }

  const unlimited = firstMatch(text, UNLIMITED);
  const revWord = firstMatch(text, REVISION_WORD);
  if (unlimited && revWord) {
    add("warning", localizeFlagMsg(lang, "unlimited", unlimited, revWord), [unlimited, revWord]);
  }

  const onePage = firstMatch(text, ONE_PAGE);
  if (onePage && pages > 1) {
    add("warning", localizeFlagMsg(lang, "onePage", onePage, pages), [onePage, items.find((i) => i.topic === "pages" && i.label === "confirmed" && i.quote && numberIn(i.quote) === pages)?.quote ?? null]);
  }

  for (const [a, b] of STYLE_CONFLICTS) {
    const x = firstMatch(text, a);
    const y = firstMatch(text, b);
    if (x && y) {
      add("warning", localizeFlagMsg(lang, "style", x, y), [x, y]);
    }
  }

  const dateItem = items.find((i) => i.label === "confirmed" && i.topic === "deadline" && i.quote && /\d/.test(normalizeDigits(i.quote)));
  const vagueTime = firstMatch(text, RUSH);
  const deadlineSettled = items.some((i) => i.topic === "deadline" && i.label === "unclear" && i.resolved);
  if (dateItem && vagueTime && !deadlineSettled) {
    add("info", localizeFlagMsg(lang, "dateRush", dateItem.quote!, vagueTime), [dateItem.quote!, vagueTime]);
  }

  return flags;
}
