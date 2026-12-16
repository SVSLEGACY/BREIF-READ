import { isPromiseOrUnsureAnswer, TOPIC_LABELS_BY_LANG, TOPIC_QUESTIONS_BY_LANG } from "./i18n";
import { TOPIC_INFO } from "./topics";
import type { Item, ProjectType, Topic } from "./types";

/** Starter list of vague words. Each one is flagged as Unclear with a quote. */
interface VagueWord { re: RegExp; topic: Topic; why: string; meanings: string[] }

export const VAGUE_WORDS: VagueWord[] = [
  { re: /\b(reasonable|fair|tight|open|small)\s+(budget|price|cost)\b/gi, topic: "budget", why: "Does not state an actual budget amount or range.", meanings: ["Under Rs 25,000", "Rs 25,000 - 60,000", "A fixed amount I will share", "Not sure"] },
  { re: /\b(flexible|open|no fixed)\s+(timeline|deadline|launch date)\b/gi, topic: "deadline", why: "No firm launch date or milestone week is agreed.", meanings: ["Within 2 weeks", "Within 1 month", "A fixed date I will share", "Not sure"] },
  { re: /\b(heavy|custom|fancy|interactive)\s+animations?\b/gi, topic: "design", why: "Custom motion scope varies widely in effort; clarify which screens need animation.", meanings: ["Subtle hover & fade effects", "Hero / scroll animations only", "Custom 3D / motion specs later", "Not sure"] },
  { re: /\b(something|anything)\s+(nice|cool|good|simple|modern|basic|clean)\b/gi, topic: "design", why: "Open-ended phrasing gives no concrete layout or visual benchmark.", meanings: ["Clean and minimal", "Like a site I will share", "Follows my brand colours", "Not sure"] },
  { re: /\b(a few|some|few)\s+(pages?|sections?|screens?)\b/gi, topic: "pages", why: "Does not say the exact number or names of pages needed.", meanings: ["1 landing page", "Home, About, Services, Contact", "5-8 pages", "Not sure"] },
  { re: /\b(extra|some|few|other)\s+(features?|things?|functionality)\b/gi, topic: "features", why: "Unspecified extras create scope creep once development starts.", meanings: ["Only listed features", "Contact form + WhatsApp only", "I will list each extra now", "Not sure"] },
  { re: /\b(maybe|probably|roughly|around)\s+(budget|timeline|deadline)\b/gi, topic: "other", why: "Hedged wording leaves scope open; confirm a firm choice before starting.", meanings: ["I will share a fixed detail", "Discuss before starting", "Not sure"] },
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
  { re: /\b(cool|awesome|stylish|sleek|trendy|aesthetic|stunning|unique|classy|elegant|flashy|eye[- ]?catching)\b/gi, topic: "design", why: "This is a subjective style opinion, not a clear visual spec.", meanings: ["Dark and sleek", "Clean and minimal", "Bold and colourful", "Like a site I will share", "Not sure"] },
  { re: /\b(multiple|several|many|lots of|various)\b/gi, topic: "features", why: "Does not specify how many or which exact items are needed.", meanings: ["2-3 key items", "4-6 items", "I will list each one", "Not sure"] },
  { re: /\b(scalable|seamless|high[- ]?converting)\b/gi, topic: "features", why: "Performance and conversion claims need measurable targets or defined architecture.", meanings: ["Standard fast load + clean UX", "Expected traffic < 10k/mo", "Specific KPI I will share", "Not sure"] },
  { re: /\bunlimited\b/gi, topic: "revisions", why: "'Unlimited' removes scope boundaries and risks endless unpaid rework.", meanings: ["Up to 2 rounds", "Up to 3 rounds", "Monthly retainer cap", "Not sure"] },
  { re: /\b(as soon as possible|at the earliest|right away|immediately)\b/gi, topic: "deadline", why: "No concrete launch date is specified.", meanings: ["Within 3 days", "Within 1 week", "A fixed date I will share", "Not sure"] },
  { re: /\bnegotiable\b/gi, topic: "budget", why: "'Negotiable' leaves budget expectations completely open.", meanings: ["A fixed amount I will share", "A range I will share", "Milestone-based budget", "Not sure"] },
  { re: /\b(tbd|to be decided|will discuss|you decide|whatever you (suggest|think|prefer))\b/gi, topic: "features", why: "Open-ended delegation leaves scope undefined until approved in writing.", meanings: ["Recommend standard options", "Keep scope minimal", "I will review your proposal", "Not sure"] },
  { re: /\b(later|eventually|sometime)\b/gi, topic: "deadline", why: "No firm milestone or handover date is attached.", meanings: ["Within 1 week", "Before launch", "A fixed date I will share", "Not sure"] },
  { re: /\banimations?\b/gi, topic: "design", why: "Does not specify how many animations or how complex they should be.", meanings: ["Subtle hover & fade effects", "Scroll animations", "Custom interactive motion", "Not sure"] },
  { re: /\b(best|top[- ]notch|world[- ]class)\b/gi, topic: "design", why: "Quality is subjective unless tied to examples or clear criteria.", meanings: ["Match a reference site", "Polished standard UI", "Not sure"] },
  { re: /\b(normal|standard|typical|regular)\b/gi, topic: "features", why: "'Standard/normal' means different things across projects; list the exact pages or features.", meanings: ["Core pages + contact form", "Standard 5-page layout", "Custom list I will share", "Not sure"] },
  { re: /\bas cheap as possible\b/gi, topic: "budget", why: "No budget amount or range is stated.", meanings: ["Under Rs 25,000", "A fixed amount I will share", "Not sure"] },
  { re: /\bfast delivery\b/gi, topic: "deadline", why: "'Fast delivery' is not a fixed launch date.", meanings: ["Within 3 days", "Within 1 week", "A fixed date I will share", "Not sure"] },
  { re: /\blike\s+(amazon|flipkart|zomato|swiggy|uber|airbnb|netflix|apple|shopify|instagram|youtube)\b/gi, topic: "features", why: "Large reference brands have dozens of features; specify only the parts you actually need.", meanings: ["Visual look only", "Core browsing + ordering only", "Full feature list I will share", "Not sure"] },
  // Hinglish (Hindi written in English letters) and Devanagari
  { re: /\b(jaldi|jldi|turant|fatafat|asani se)\b/gi, topic: "deadline", why: "'Jaldi' (quickly) is not a date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /\b(achha|accha|acha|badhiya|mast|zabardast)\b/gi, topic: "design", why: "This is an opinion about quality, not a measurable requirement.", meanings: ["Similar to a site I will share", "Follows my brand colours", "Designer's choice", "Not sure"] },
  { re: /\b(sasta|sasti|kam\s*budget|budget\s*flexible|flexible\s*budget)\b/gi, topic: "budget", why: "No concrete budget amount is stated.", meanings: ["A fixed amount I will share", "A range I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(जल्दी|जल्द|तुरंत|फटाफट)(?![\p{L}\p{M}])/gu, topic: "deadline", why: "Quickly is not a date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(सस्ता|सस्ती|कम\s*बजट|कम\s*खर्च|लचीला\s*बजट|बजट\s*लचीला)(?![\p{L}\p{M}])/gu, topic: "budget", why: "Cheap or flexible wording does not give a concrete budget amount.", meanings: ["A fixed amount I will share", "A range I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(अच्छा|बढ़िया|बेहतरीन)(?![\p{L}\p{M}])/gu, topic: "design", why: "This is an opinion, not a measurable requirement.", meanings: ["Similar to a site I will share", "Designer's choice", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(सिंपल|सरल|साधारण)(?![\p{L}\p{M}])/gu, topic: "features", why: "'Simple' does not specify exact pages or features.", meanings: ["One page", "Core pages only", "Few features but polished", "Not sure"] },
  // Marathi (Devanagari — distinct from Hindi rules above to avoid duplicates — and Roman transliteration)
  { re: /(?<![\p{L}\p{M}])(लवकर|तात्काळ|तातडीने)(?![\p{L}\p{M}])/gu, topic: "deadline", why: "'लवकर' (quickly) does not give a fixed date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(स्वस्त|कमी\s*बजेट|कमीत\s*कमी|लवचिक(\s*बजेट)?|बजेट\s*(स्वस्त|कमी|लवचिक))(?![\p{L}\p{M}])/gu, topic: "budget", why: "This does not state an exact budget amount or range.", meanings: ["A fixed amount I will share", "A range I will share", "Pay per phase", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(छान|सुंदर|आकर्षक|आधुनिक|मस्त|जबरदस्त|भन्नाट)(?![\p{L}\p{M}])/gu, topic: "design", why: "Style quality is subjective without reference links or clear specs.", meanings: ["Clean and minimal", "Bold and colourful", "Like a site I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(साधी|साधे|साधा|सोपी|सोपे)(?![\p{L}\p{M}])/gu, topic: "features", why: "'Simple' does not define which pages or features are included.", meanings: ["One page", "Core pages only", "Few features but polished", "Not sure"] },
  { re: /\b(lavkar|tatkal|tatadine)\b/gi, topic: "deadline", why: "'Lavkar' (quickly) is not a date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /\b(swast|swasta|kami\s*budget|kamit\s*kami|budget\s*(kami|kam|swast))\b/gi, topic: "budget", why: "No concrete budget amount is stated.", meanings: ["A fixed amount I will share", "A range I will share", "Not sure"] },
  { re: /\b(chhan|chhaan|sundar|aadhunik|adhunik)\b/gi, topic: "design", why: "Subjective style wording needs concrete visual direction.", meanings: ["Clean and minimal", "Bold and colourful", "Like a site I will share", "Not sure"] },
  { re: /\b(sadhi|sadhe|sadha|sopi)\b/gi, topic: "features", why: "'Sadha/Simple' does not specify exact pages or features.", meanings: ["One page", "Core pages only", "Few features but polished", "Not sure"] },
  // Tamil (Tamil script and Roman Tanglish)
  { re: /(?<![\p{L}\p{M}])(சீக்கிரம்|சீக்கிரமாக|உடனே|உடனடியாக|அவசரம்|அவசரமாக)(?![\p{L}\p{M}])/gu, topic: "deadline", why: "No fixed deadline date is given.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(மலிவான(\s*பட்ஜெட்)?|மலிவு|கம்மி\s*பட்ஜெட்|குறைந்த\s*பட்ஜெட்|நெகிழ்வான(\s*பட்ஜெட்)?|பட்ஜெட்\s*(கம்மி|குறைவு|மலிவு|மலிவான))(?![\p{L}\p{M}])/gu, topic: "budget", why: "No exact budget amount or range is stated.", meanings: ["A fixed amount I will share", "A range I will share", "Pay per phase", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(நவீன|அழகான|நல்ல)(?![\p{L}\p{M}])/gu, topic: "design", why: "Visual style needs specific examples or brand preferences.", meanings: ["Clean and minimal", "Bold and colourful", "Like a site I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(எளிமையான|சிம்பிள்)(?![\p{L}\p{M}])/gu, topic: "features", why: "Does not specify which exact pages or features are included.", meanings: ["One page", "Core pages only", "Few features but polished", "Not sure"] },
  { re: /\b(seekiram|seekirama|udane|avasaram|avasarama)\b/gi, topic: "deadline", why: "Urgency wording is not a concrete deadline date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /\b(malivu|maliva|kammi\s*budget|kuraindha\s*budget|budget\s*kammi)\b/gi, topic: "budget", why: "No concrete budget amount is given.", meanings: ["A fixed amount I will share", "A range I will share", "Not sure"] },
  { re: /\b(naveena|azhaga|azhagaana|nalla)\b/gi, topic: "design", why: "Subjective design opinion needs reference sites or clear style.", meanings: ["Clean and minimal", "Bold and colourful", "Like a site I will share", "Not sure"] },
  { re: /\b(elimaiya|elimaiyana)\b/gi, topic: "features", why: "'Simple' leaves exact pages and features open.", meanings: ["One page", "Core pages only", "Not sure"] },
  // Bengali (Bengali script and Roman Banglish)
  { re: /(?<![\p{L}\p{M}])(তাড়াতাড়ি|তাড়াতাড়ি|শীঘ্রই|জরুরি|দ্রুত)(?![\p{L}\p{M}])/gu, topic: "deadline", why: "Urgency wording is not a concrete launch date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(সস্তা|কম\s*(বাজেট|খরচ)|নমনীয়|বাজেট\s*(কম|সস্তা|নমনীয়))(?![\p{L}\p{M}])/gu, topic: "budget", why: "No concrete budget figure or range is provided.", meanings: ["A fixed amount I will share", "A range I will share", "Pay per phase", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(আধুনিক|সুন্দর|ভালো)(?![\p{L}\p{M}])/gu, topic: "design", why: "Subjective style wording needs concrete visual direction.", meanings: ["Clean and minimal", "Bold and colourful", "Like a site I will share", "Not sure"] },
  { re: /(?<![\p{L}\p{M}])(সাধারণ|সহজ|সিম্পল)(?![\p{L}\p{M}])/gu, topic: "features", why: "Does not specify which pages or features are included.", meanings: ["One page", "Core pages only", "Few features but polished", "Not sure"] },
  { re: /\b(taratari|taarataari|shighroi|joruri)\b/gi, topic: "deadline", why: "'Taratari' (quickly) is not a firm deadline date.", meanings: ["Within 3 days", "Within a week", "A fixed date I will share", "Not sure"] },
  { re: /\b(sosta|kom\s*(budget|khoroch|daame)|budget\s*kom(\s+er\s+moddhe)?)\b/gi, topic: "budget", why: "No exact budget amount is given.", meanings: ["A fixed amount I will share", "A range I will share", "Not sure"] },
  { re: /\b(bhalo|valo|sundor)\b/gi, topic: "design", why: "Subjective quality wording needs concrete design preferences.", meanings: ["Clean and minimal", "Like a site I will share", "Follows brand colours", "Not sure"] },
  { re: /\b(sadharan|sohoj|shohoj)\b/gi, topic: "features", why: "'Sohoj/Sadharan' does not specify which exact features are needed.", meanings: ["One page", "Core pages only", "Not sure"] },
  { re: /\b(etc\.?|and so on|and more)\b/gi, topic: "features", why: "The list is open-ended, so scope is unclear.", meanings: ["Only what is listed", "More items I will list", "Not sure"] },
];

/** Scan the request for vague words and return non-overlapping Unclear items ordered by text position. */
export function scanVague(text: string): Omit<Item, "id">[] {
  const candidates: (Omit<Item, "id"> & { start: number; end: number })[] = [];
  for (const v of VAGUE_WORDS) {
    v.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = v.re.exec(text)) !== null) {
      candidates.push({
        topic: v.topic, category: "decision", label: "unclear",
        text: `Vague wording: "${m[0]}"`, quote: text.slice(m.index, m.index + m[0].length),
        why: v.why, meanings: v.meanings, start: m.index, end: m.index + m[0].length,
        source: "rules",
      });
    }
  }
  candidates.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const kept: (Omit<Item, "id"> & { start: number; end: number })[] = [];
  for (const c of candidates) {
    if (kept.some((k) => k.start < c.end && c.start < k.end)) continue;
    kept.push(c);
  }
  kept.sort((a, b) => a.start - b.start);
  return kept;
}

export function detectProjectType(text: string): ProjectType {
  if (/\b(online store|e-?commerce|webshop|web shop|storefront|shopify|woocommerce|sell(ing)? (my )?(products|items) online|online shop)\b|(?<![\p{L}\p{M}])(ऑनलाइन स्टोअर|ऑनलाइन दुकान|ஆன்லைன் கடை|ஆன்லைன் ஸ்டோர்|অনলাইন স্টোর|অনলাইন দোকান|ই-কমার্স)(?![\p{L}\p{M}])/iu.test(text)) return "ecommerce";
  if (/\b(portfolio|personal (web)?site|resume site|cv site)\b|(?<![\p{L}\p{M}])(पोर्टफोलिओ|போர்ட்ஃபோலியோ|পোর্টফোলিও)(?![\p{L}\p{M}])/iu.test(text)) return "portfolio";
  if (/\b(website|web site|landing page|web page|webpage)\b|(?<![\p{L}\p{M}])(वेबसाइट|वेबसाईट|இணையதளம்|வெப்சைட்|ওয়েবসাইট|ওয়েবসাইট)(?![\p{L}\p{M}])/iu.test(text)) return "website";
  if (/\b(mobile app|android app|ios app|web app|saas|dashboard|crm|chrome extension|app)\b|(?<![\p{L}\p{M}])(ॲप|ऐप|செயலி|অ্যাপ)(?![\p{L}\p{M}])/iu.test(text)) return "app";
  if (/\b(logo|branding|brand identity|ui\/?ux|figma|poster|flyer|banner)\b|(?<![\p{L}\p{M}])(लोगो|ब्रँडिंग|லோகோ|লোগো)(?![\p{L}\p{M}])/iu.test(text)) return "design";
  if (/\b(video|reel|animation|promo|youtube|edit(ing)?)\b|(?<![\p{L}\p{M}])(व्हिडिओ|வீடியோ|ভিডিও)(?![\p{L}\p{M}])/iu.test(text)) return "video";
  return "other";
}

const MONTH = "(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?|जानेवारी|फेब्रुवारी|मार्च|एप्रिल|मे|जून|जुलै|ऑगस्ट|सप्टेंबर|ऑक्टोबर|नोव्हेंबर|डिसेंबर|ஜனவரி|பிப்ரவரி|மார்ச்|ஏப்ரல்|மே|ஜூன்|ஜூலை|ஆகஸ்ட்|செப்டம்பர்|அக்டோபர்|நவம்பர்|டிசம்பர்|জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর)";
const FEATURE_WORDS = /\b(online ordering|payment gateway|payments?|checkout|cart|otp login|social login|google auth|login|sign[- ]?up|authentication|blog|contact form|whatsapp( chat| button)?|gallery|class booking form|booking( form)?|appointment|order tracking|inventory|invoices?|pdf export|pricing table|search|chat|newsletter|dashboard|admin panel|role[- ]?based access|class timings?|cms|seo|analytics|calendar|scheduling|notifications?|multi[- ]?language|dark mode|filters?|reviews?|testimonials?|google maps?)\b|(?<![\p{L}\p{M}])(ऑनलाइन ऑर्डरिंग|ऑनलाइन ऑर्डर|ऑनलाइन बुकिंग|बुकिंग|कॉन्टॅक्ट फॉर्म|कॉन्टैक्ट फॉर्म|व्हॉट्सॲप|व्हाट्सएप|लॉगिन|डॅशबोर्ड|डैशबोर्ड|ஆன்லைன் ஆர்டர்|புக்கிங்|காண்டாக்ட் ஃபார்ம்|வாட்ஸ்அப்|லாகின்|டேஷ்போர்டு|অনলাইন অর্ডার|বুকিং|কন্টাক্ট ফর্ম|হোয়াটসঅ্যাপ|লগইন|ড্যাশবোর্ড)(?![\p{L}\p{M}])/giu;

/** Very small extractor used when the AI model is unavailable (or to fill missed deterministic items). */
export function fallbackExtract(text: string): Omit<Item, "id">[] {
  const out: Omit<Item, "id">[] = [];
  const seenSpan = new Set<string>();
  const add = (re: RegExp, topic: Topic, category: Item["category"], label: string) => {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const start = m.index;
      const end = m.index + m[0].length;
      const k = `${topic}:${start}:${end}`;
      if (!seenSpan.has(k)) {
        seenSpan.add(k);
        out.push({
          topic, category, label: "confirmed", text: `${label}: ${m[0]}`, quote: m[0],
          why: "Found by simple pattern matching.", start, end, source: "rules",
        });
      }
      if (!re.global) break;
    }
  };
  add(/(?<![\p{L}\p{M}])([\d०-९௦-௯০-৯]+|one|two|three|four|five|six|seven|eight|nine|ten|तीन|चार|पाच|पाँच|पांच|सहा|सात|आठ|दहा|दस|மூன்று|நான்கு|ஐந்து|ஆறு|எட்டு|பத்து|তিন|চার|পাঁচ|ছয়|আট|দশ)[\s-]*(pages?|पृष्ठे|पृष्ठ|पाने|पानांची|पेजेस|पेज|பக்கம்|பக்கங்கள்|பக்க|பேஜ்|পৃষ্ঠা|পৃষ্ঠার|পাতা|পেজ)(?![\p{L}\p{M}])|\blanding page\b/giu, "pages", "deliverable", "Page scope");
  add(new RegExp(`(?<![\\p{L}\\p{M}])([\\d०-९௦-௯০-৯]{1,2}(st|nd|rd|th)?\\s+(of\\s+)?${MONTH}(\\s+\\d{4})?|${MONTH}\\s+[\\d०-९௦-௯০-৯]{1,2}(st|nd|rd|th)?(,?\\s+\\d{4})?|end\\s+of\\s+${MONTH}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})(?![\\p{L}\\p{M}])`, "giu"), "deadline", "date", "Date");
  add(/\b(within|in)\s+\d+\s+(days?|weeks?|months?)\b|(?<![\p{L}\p{M}])[\d०-९௦-௯০-৯]+\s*(दिवस|दिवसांत|दिन|दिनों में|आठवडे|आठवड्यात|हफ्ते|नाள்|நாட்கள்|நாளில்|வாரம்|வாரத்தில்|மாதம்|দিন|দিনের মধ্যে|সপ্তাহ|সপ্তাহে|মাস)(?![\p{L}\p{M}])/giu, "deadline", "date", "Timeframe");
  add(/(₹|৳|\b(?:rs\.?|inr|usd|eur)|\$|€|रुपये|ரூ\.?|ரூபாய்|টাকা)\s?[\d०-९௦-௯০-৯][\d०-९௦-௯০-৯,]*(\.\d+)?\s?k?|(?<![\p{L}\p{M}])[\d०-९௦-௯০-৯][\d०-९௦-௯০-৯,]*(\.\d+)?\s?(k\b|rupees|dollars|usd|inr|hazaar|lakh|lac|रुपये|हजार|हज़ार|लाख|ரூபாய்|ஆயிரம்|லட்சம்|টাকা|হাজার|লক্ষ|লাখ)(?![\p{L}\p{M}])/giu, "budget", "constraint", "Budget");
  add(FEATURE_WORDS, "features", "feature", "Feature");
  add(/\b(one|single)[- ]page\s*(website|site)?\b/gi, "pages", "deliverable", "Page scope");
  add(/\b(home|about(\s+us)?|services|menu|pricing|trainers|classes|gallery|faq|portfolio)\s*(?:,|\/|&|\band\b)\s*(?:[a-z]+\s*(?:,|\/|&|\band\b)\s*)*(home|about(\s+us)?|services|menu|pricing|trainers|classes|gallery|faq|contact(\s+us)?|portfolio)\b/gi, "pages", "deliverable", "Page list");
  add(/\b(within|in|by|before|under)\s+(a|an|one|two|three|four|five|six)\s+(days?|weeks?|months?)\b|\b(by|before)\s+(next\s+|this\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, "deadline", "date", "Timeframe");
  add(/\b(ten|fifteen|twenty|twenty[- ]five|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\s+(thousand|lakh)\s*(rupees|inr|rs|dollars)?\b|\bbudget\s*(?:is|of|around|under|up\s+to|:)?\s*(?:rs\.?|inr|₹|\$|€|৳)?\s*\d[\d,]*k?\b/gi, "budget", "constraint", "Budget");
  add(/\b(i|we)\s*(will|'ll|can|already)?\s*(provide|send|share|give|have)\s+(you\s+)?(the\s+|all\s+)?(content|text|photos|images|logo|copy|branding)\b|\b(content|photos|images|logo)\s+(is|are)\s+ready\b/gi, "content", "responsibility", "Content owner");
  add(/\b(domain|hosting|vercel|netlify|hostinger|godaddy|aws|cloudflare|namecheap|wordpress|webflow|shopify|wix)\b|(?<![\p{L}\p{M}])(डोमेन|होस्टिंग|डொமைன்|ஹோஸ்டிங்|ডোমেইন|হোস্টিং)(?![\p{L}\p{M}])/giu, "hosting", "constraint", "Hosting");
  add(/\b(android|ios|iphone|web app|mobile app|desktop|instagram reels?|youtube|play store|app store)\b/gi, "platform", "constraint", "Platform");
  add(/\b(png|svg|pdf|mp4|mov|figma|psd|ai|source code|github repo|deployed site|live website|apk|ipa|wordpress theme|canva)\b/gi, "deliverables", "deliverable", "Deliverable format");
  add(/\b(upon sign[- ]?off|after final approval|once i (test|approve)|when (all listed features work|i approve the final version)|live on our domain)\b/gi, "done", "decision", "Acceptance criteria");
  add(/\b(kal|parso|aaj)\s+tak\b|(?<![\p{L}\p{M}])(कल|आज|परसों)\s+तक(?![\p{L}\p{M}])/giu, "deadline", "date", "Timeframe");
  add(/\b(is|agle)\s+(hafte|mahine)\b/gi, "deadline", "date", "Timeframe");
  add(/(?<![\p{L}\p{M}])(upi|razorpay|stripe|paypal|cash on delivery|cod|net banking|credit card|debit card|card payments?|bkash|nagad|यूपीआय|युपीआय|यूपीआई|யுபிஐ|ইউপিআই|বিকাশ|নগদ|ক্যাশ অন ডেলিভারি)(?![\p{L}\p{M}])/giu, "payments", "feature", "Payment method");
  add(/(?<![\p{L}\p{M}])[\d०-९௦-௯০-৯]+\+?\s*(products|items|skus|उत्पादने|प्रॉडक्ट्स|பொருட்கள்|ப்ராடக்ட்ஸ்|পণ্য|প্রোডাক্ট)(?![\p{L}\p{M}])/giu, "products", "deliverable", "Catalogue size");
  add(/\b(\d+|one|two|three|four|five)\s+(rounds?\s+of\s+(changes?|revisions?)|revisions?|rounds?)\b|(?<![\p{L}\p{M}])[\d०-९௦-௯০-৯]+\s*(टप्पे|राउंड|बदलाव|சுற்று|சுற்றுகள்|রাউন্ড)(?![\p{L}\p{M}])/giu, "revisions", "constraint", "Revisions");

  return out;
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  mr: "Marathi",
  ta: "Tamil",
  bn: "Bengali",
  te: "Telugu",
  gu: "Gujarati",
  und: "Detected text",
};

export function languageLabel(code: string): string {
  const norm = code.trim().toLowerCase().split(/[-_]/)[0];
  return LANGUAGE_NAMES[norm] || norm.toUpperCase();
}

/**
 * Deterministic script + Hinglish / Romanized language detector for Step 1 auto-prompting.
 * Avoids false positives on plain English sentences by requiring non-ASCII script OR clear Romanized markers.
 */
export function detectScriptLanguage(text: string): { code: string; label: string } {
  if (/[\u0B80-\u0BFF]/.test(text)) return { code: "ta", label: "Tamil" };
  if (/[\u0980-\u09FF]/.test(text)) return { code: "bn", label: "Bengali" };
  if (/[\u0900-\u097F]/.test(text)) {
    const mrHits = text.match(/(?<![\p{L}\p{M}])(मला|माझ्या|माझी|माझे|माझा|हवी|हवे|हवा|आहे|आहेत|पाहिजे|साठी|लवकर|स्वस्त|छान|साधी|साधे|तात्काळ|पाने|पानांची|बनवायची|बनवून|उत्पादने|तुमचे|द्या)(?![\p{L}\p{M}])/gu)?.length ?? 0;
    const hiHits = text.match(/(?<![\p{L}\p{M}])(मुझे|चाहिए|मेरा|मेरी|मेरे|अपने|अपनी|हैं|है|के\s*लिए|जल्दी|सस्ता|सस्ती|अच्छा|बढ़िया|बनवाना|बनवानी|करना|हमें|हमारा)(?![\p{L}\p{M}])/gu)?.length ?? 0;
    if (mrHits > hiHits) return { code: "mr", label: "Marathi" };
    return { code: "hi", label: "Hindi" };
  }
  // Romanized regional language markers (count hits so single accidental English words never trigger)
  const mrHits = text.match(/\b(mala|maza|majhya|majhi|pahije|havi|aahe|ahet|lavkar|swast|swasta|chhan|chhaan|sadhi|sadhe|sathi|kadhich|banva|banvaychi|dukan|kamit kami|paane)\b/gi)?.length ?? 0;
  const taHits = text.match(/\b(venum|vendum|enaku|enakku|seekiram|seekirama|nalla|azhaga|azhagaana|malivu|kammi|pannanum|pannunga|pothum|irukku|kulla|kadaikku|enna|pakkam|evlo|romba|thevai)\b/gi)?.length ?? 0;
  const bnHits = text.match(/\b(amar|amader|chai|lagbe|taratari|taarataari|shighroi|bhalo|valo|sundor|sohoj|shohoj|sosta|kom|dorkar|jonno|ekta|moddhe|koto|korben|korbo|kobe|taka)\b/gi)?.length ?? 0;
  const hiHits = text.match(/\b(mujhe|mujhko|chahiye|chahte|bhai|humko|hamare|apne|jaldi|jldi|sasta|sasti|achha|accha|badhiya|kitna|kitne|hazaar|kijiye|banwana|banwani|banwa|karna|liye|paisa|rupaye|tak|hafte|mahine)\b/gi)?.length ?? 0;

  const scores: Array<[number, { code: string; label: string }]> = [
    [mrHits, { code: "mr", label: "Marathi" }],
    [taHits, { code: "ta", label: "Tamil" }],
    [bnHits, { code: "bn", label: "Bengali" }],
    [hiHits, { code: "hi", label: "Hindi" }],
  ];
  scores.sort((a, b) => b[0] - a[0]);
  if (scores[0][0] >= 2) return scores[0][1];
  return { code: "en", label: "English" };
}

const REPLY_TOPIC_RULES: [Topic, RegExp][] = [
  ["payments", /\b(payments?|payment methods?|upi|cards?|पेमेंट|भुगतान|கட்டண|পেমেন্ট)\b/i],
  ["products", /\b(products?|catalogue|catalog|skus?|प्रोडक्ट्स|उत्पादने|பொருட்கள்|পণ্য)\b/i],
  ["deliverables", /\b(deliverables?|final files?|formats?|फ़ाइलें|फाइल्स|கோப்புகள்|ফাইল)\b/i],
  ["done", /\b(definition of done|finished|accepted|sign[- ]?off|स्वीकृत|मंजूर|நிறைவு|সম্পূর্ণ)\b/i],
  ["revisions", /\b(revisions?|rounds? of changes?|राउंड|बदलाव|टप्पे|சுற்று|রাউন্ড)\b/i],
  ["hosting", /\b(hosting|domain|server|होस्टिंग|डोमेन|ஹோஸ்டிங்|டொமைன்|হোস্টিং|ডোমেইন)\b/i],
  ["platform", /\b(platform|where .* runs?|published|android|iphone|प्लेटफ़ॉर्म|प्लॅटफॉर्म|பயன்பாடு|প্ল্যাটফর্ম)\b/i],
  ["content", /\b(content|photos?|logo|text, photos|मजकूर|फ़ोटो|फ़ोटोज|साहित्य|உரை|புகைப்பட|লেখা|ছবি)\b/i],
  ["design", /\b(look and style|style|look|design|theme|aesthetic|डिज़ाइन|डिझाइन|लूक|लुक|வடிவமைப்பு|தோற்றம்|ডিজাইন|লুক)\b/i],
  ["pages", /\b(pages?|sections?|पेज|पाने|विभाग|பக்கங்கள்|பிரிவு|পৃষ্ঠা|সেকশন)\b/i],
  ["features", /\b(features?|functions?|must it (be able to )?do|फ़ीचर्स|वैशिष्ट्ये|வசதிகள்|ফিচার)\b/i],
  ["deadline", /\b(deadline|exact date|when|timeline|fixed|तारीख|समय-सीमा|कधी|தேதி|காலக்கெடு|তারিখ|সময়সীমা)\b/i],
  ["budget", /\b(budget|amount|range|cost|price|बजट|बजेट|रक्कम|पैसे|பட்ஜெட்|தொகை|বাজেট)\b/i],
  ["audience", /\b(audience|main users|customers|ग्राहक|वापरकर्ते|उपयोगकर्ता|பயனர்கள்|வாடிக்கையாளர்|গ্রাহক|ব্যবহারকারী)\b/i],
];

const LOCALIZED_LABEL_AND_QUESTION_MAP: Array<[string, Topic]> = (() => {
  const entries: Array<[string, Topic]> = [];
  for (const labels of Object.values(TOPIC_LABELS_BY_LANG)) {
    for (const [t, label] of Object.entries(labels) as [Topic, string][]) {
      if (t !== "other") entries.push([label.toLowerCase(), t]);
    }
  }
  for (const specs of Object.values(TOPIC_QUESTIONS_BY_LANG)) {
    for (const [t, spec] of Object.entries(specs) as [Topic, { question: string }][]) {
      if (t !== "other") entries.push([spec.question.toLowerCase().replace(/[?:।.]+$/, ""), t]);
    }
  }
  return entries;
})();

function topicForPrompt(promptPart: string): Topic | null {
  const lower = promptPart.trim().toLowerCase().replace(/[?:।.]+$/, "");
  for (const [topic, info] of Object.entries(TOPIC_INFO) as [Topic, { label: string; question: string }][]) {
    if (topic === "other") continue;
    if (lower === info.label.toLowerCase() || lower === info.question.toLowerCase().replace(/[?:]+$/, "")) return topic;
  }
  for (const [phrase, topic] of LOCALIZED_LABEL_AND_QUESTION_MAP) {
    if (lower === phrase || lower.endsWith(phrase)) return topic;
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
      // "Not sure" (any language) and promise-only chips ("I will share") settle nothing yet.
      const skip = isPromiseOrUnsureAnswer(ans);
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
