import { isUnconfirmedValue, TBC_BY_LANG, TOPIC_LABELS_BY_LANG, TYPE_LABEL_BY_LANG, UI_STRINGS, type AppLang } from "./i18n";
import { CHECKLISTS, TOPIC_INFO } from "./topics";
import type { Analysis, Flag, Item, Question } from "./types";

export interface BriefField { key: string; label: string; value: string; note?: string }

export const TBC = "To be confirmed";

/** Notes shown under a brief field when its value came from the user instead of the request. */
export const NOTE_PICKED = "Selected answer (not from the original request)";
export const NOTE_TYPED = "You typed";
export const NOTE_ALSO = "Mentioned in your typed answer (not from the original request)";
export const isUserAnswerNote = (n?: string) => !!n && (n.startsWith("Selected answer") || n.startsWith(NOTE_TYPED) || n.startsWith("Mentioned in your typed"));

/** Exact quote, marked when it came from the client's reply rather than the original request. */
function withSource(i: Item, lang: AppLang = "en"): string {
  const tag = UI_STRINGS[lang].clientReplyTag;
  return i.origin === "reply" ? `${i.quote!} (${tag})` : i.quote!;
}

/**
 * Builds the brief from CONFIRMED items only, using each item's exact quote.
 * Everything else is marked unconfirmed. No model text is used here.
 */
export function buildBrief(a: Analysis, lang: AppLang = "en"): { fields: BriefField[]; checklist: string } {
  const fields: BriefField[] = [];
  const tbc = TBC_BY_LANG[lang];
  const labelFor = (t: keyof typeof TOPIC_INFO) => (lang === "en" ? TOPIC_INFO[t].label : TOPIC_LABELS_BY_LANG[lang][t]);

  for (const t of CHECKLISTS[a.projectType]) {
    const confirmed = a.items.filter((i) => i.topic === t && i.label === "confirmed" && i.quote);
    const unclear = a.items.filter((i) => i.topic === t && i.label === "unclear" && i.quote);
    if (confirmed.length) {
      fields.push({ key: t, label: labelFor(t), value: [...new Set(confirmed.map((i) => withSource(i, lang)))].join("; ") });
    } else {
      const clientPrefix =
        lang === "en"
          ? "Client wrote"
          : lang === "hi"
          ? "क्लाइंट ने लिखा"
          : lang === "mr"
          ? "क्लायंटने लिहिले"
          : lang === "ta"
          ? "வாடிக்கையாளர் எழுதியது"
          : "ক্লায়েন্ট লিখেছেন";
      fields.push({
        key: t,
        label: labelFor(t),
        value: tbc,
        note: unclear.length ? `${clientPrefix}: ${[...new Set(unclear.map((u) => `"${u.quote}"`))].join(", ")}` : undefined,
      });
    }
  }
  const covered = new Set(CHECKLISTS[a.projectType]);
  const others = a.items.filter((i) => i.label === "confirmed" && i.quote && !covered.has(i.topic));
  if (others.length) {
    const otherLabel =
      lang === "en"
        ? "Other confirmed details"
        : lang === "hi"
        ? "अन्य स्पष्ट विवरण"
        : lang === "mr"
        ? "इतर निश्चित तपशील"
        : lang === "ta"
        ? "பிற உறுதி செய்யப்பட்ட விவரங்கள்"
        : "অন্যান্য নিশ্চিত তথ্য";
    fields.push({ key: "other", label: otherLabel, value: [...new Set(others.map((i) => withSource(i, lang)))].join("; ") });
  }

  const lines: string[] = [];
  const seen = new Set<string>();
  for (const i of a.items) {
    if (i.label === "confirmed" && i.quote && (i.category === "deliverable" || i.category === "feature") && !seen.has(i.quote.toLowerCase())) {
      seen.add(i.quote.toLowerCase());
      lines.push(`[ ] ${withSource(i, lang)}`);
    }
  }
  for (const t of CHECKLISTS[a.projectType]) {
    if (["pages", "features", "deliverables", "content"].includes(t)) {
      const f = fields.find((x) => x.key === t);
      if (f && isUnconfirmedValue(f.value)) lines.push(`[ ] ${labelFor(t)}: ${tbc}`);
    }
  }
  return { fields, checklist: lines.join("\n") };
}

/** Keep unedited "[ ] Topic: <tbc>" checklist rows synced with answers from Clarify. */
export function syncChecklistWithFields(baseChecklist: string, fields: BriefField[], lang: AppLang = "en"): string {
  const tbc = TBC_BY_LANG[lang];
  const byLine = new Map<string, BriefField>();
  for (const f of fields) {
    byLine.set(`[ ] ${f.label}: ${tbc}`, f);
    byLine.set(`[ ] ${f.label}: ${TBC}`, f);
  }
  return baseChecklist
    .split("\n")
    .map((line) => {
      const f = byLine.get(line);
      if (!f) return line;
      const val = f.value.trim();
      return val && !isUnconfirmedValue(val) ? `[ ] ${f.label}: ${val}` : line;
    })
    .join("\n");
}

export function buildOutOfScope(fields: BriefField[], flags: Flag[], lang: AppLang = "en"): string {
  const openSuffix =
    lang === "en"
      ? "not agreed yet (excluded unless confirmed separately)"
      : lang === "hi"
      ? "अभी तय नहीं हुआ (अलग से जुड़ने तक शामिल नहीं)"
      : lang === "mr"
      ? "अजून ठरलेले नाही (स्वतंत्रपणे निश्चित करेपर्यंत वगळलेले)"
      : lang === "ta"
      ? "இன்னும் உறுதி செய்யப்படவில்லை (தனியாகச் சேர்க்காவிட்டால் இதில் அடங்காது)"
      : "এখনও চূড়ান্ত হয়নি (আলাদাভাবে নিশ্চিত না হলে অন্তর্ভুক্ত নয়)";
  const clarifyPrefix =
    lang === "en"
      ? "Needs clarification"
      : lang === "hi"
      ? "स्पष्टीकरण ज़रूरी"
      : lang === "mr"
      ? "स्पष्टीकरण आवश्यक"
      : lang === "ta"
      ? "தெளிவு தேவை"
      : "স্পষ্ট করা প্রয়োজন";
  const footerLine =
    lang === "en"
      ? "- Any pages, features, extra revision rounds, or integrations not listed in the deliverables checklist require a separate quote."
      : lang === "hi"
      ? "- चेकलिस्ट में न दिए गए अतिरिक्त पेज, फ़ीचर, रिवीज़न या इंटीग्रेशन के लिए अलग शुल्क लगेगा।"
      : lang === "mr"
      ? "- यादीत नसलेली अतिरिक्त पाने, वैशिष्ट्ये, बदलांचे टप्पे किंवा इंटिग्रेशन यासाठी स्वतंत्र कोट लागेल."
      : lang === "ta"
      ? "- பட்டியலில் இல்லாத கூடுதல் பக்கங்கள், வசதிகள் அல்லது திருத்தங்களுக்குத் தனி கட்டணம் பொருந்தும்."
      : "- চেকলিস্টে উল্লেখ না থাকা অতিরিক্ত পৃষ্ঠা, ফিচার, রিভিশন বা ইন্টিগ্রেশনের জন্য আলাদা কোট লাগবে।";

  const lines: string[] = [];
  for (const f of fields) {
    if (isUnconfirmedValue(f.value)) {
      lines.push(`- ${f.label}: ${openSuffix}`);
    }
  }
  for (const flag of flags) {
    lines.push(`- ${clarifyPrefix}: ${flag.message}`);
  }
  lines.push(footerLine);
  return lines.join("\n");
}

export function briefToText(a: Analysis, fields: BriefField[], outOfScope?: string, lang: AppLang = "en"): string {
  const typeLabel = TYPE_LABEL_BY_LANG[lang][a.projectType];
  const head =
    lang === "en"
      ? `PROJECT BRIEF (draft)\nProject type: ${typeLabel}\n`
      : lang === "hi"
      ? `प्रोजेक्ट ब्रीफ़ (ड्राफ़्ट)\nप्रोजेक्ट प्रकार: ${typeLabel}\n`
      : lang === "mr"
      ? `प्रोजेक्ट ब्रीफ (मसुदा)\nप्रोजेक्ट प्रकार: ${typeLabel}\n`
      : lang === "ta"
      ? `திட்ட வரைவு (Brief)\nதிட்ட வகை: ${typeLabel}\n`
      : `প্রজেক্ট ব্রিফ (খসড়া)\nপ্রজেক্ট ধরন: ${typeLabel}\n`;
  const oosHead = UI_STRINGS[lang].exclusionsHeading.toUpperCase();
  const base = head + fields.map((f) => `${f.label}: ${f.value}`).join("\n");
  return outOfScope?.trim() ? `${base}\n\n${oosHead}\n${outOfScope.trim()}` : base;
}

export function questionsToText(qs: Question[], lang: AppLang = "en"): string {
  const header =
    lang === "en"
      ? "Questions to confirm before we start:"
      : lang === "hi"
      ? "शुरू करने से पहले स्पष्ट करने के लिए सवाल:"
      : lang === "mr"
      ? "सुरू करण्यापूर्वी स्पष्ट करण्याचे प्रश्न:"
      : lang === "ta"
      ? "தொடங்கும் முன் உறுதி செய்ய வேண்டிய கேள்விகள்:"
      : "শুরু করার আগে নিশ্চিত করার প্রশ্নসমূহ:";
  const optWord = lang === "en" ? "Options" : lang === "hi" ? "विकल्प" : lang === "mr" ? "पर्याय" : lang === "ta" ? "விருப்பங்கள்" : "বিকল্প";
  const lines = qs.map((q, i) => {
    const opts = q.options?.length ? ` (${optWord}: ${q.options.join(" / ")})` : "";
    return `${i + 1}. [${q.priority}] ${q.question}${opts}`;
  });
  return `${header}\n${lines.join("\n")}`;
}
