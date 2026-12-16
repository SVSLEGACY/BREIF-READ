import { isUnconfirmedValue, TYPE_LABEL_BY_LANG, UI_STRINGS, type AppLang } from "./i18n";
import { type BriefField } from "./brief";
import type { Analysis, Question } from "./types";

function optionsText(q: Question, lang: AppLang = "en"): string {
  const notSure = UI_STRINGS[lang].notSureLabel;
  const clean = (q.options ?? []).filter((o) => o !== "Not sure" && o !== notSure);
  if (!clean.length) return "";
  const prefix =
    lang === "en"
      ? "for example:"
      : lang === "hi"
      ? "उदाहरण:"
      : lang === "mr"
      ? "उदा.:"
      : lang === "ta"
      ? "உதா.:"
      : "যেমন:";
  return ` (${prefix} ${clean.join(" / ")})`;
}

/** Polite email that asks only the questions that are still open. */
export function questionsAsEmail(a: Analysis, qs: Question[], lang: AppLang = "en"): string {
  const lines = qs.map((q, i) => `${i + 1}. ${q.question}${optionsText(q, lang)}`).join("\n");
  const typeLabel = TYPE_LABEL_BY_LANG[lang][a.projectType];
  if (lang === "en") {
    return [
      `Subject: A few quick questions before we start your ${typeLabel.toLowerCase()}`,
      "",
      "Hi,",
      "",
      "Thanks for sending the details. To make sure I build exactly what you have in mind, could you answer these?",
      "",
      lines,
      "",
      "Once I have your answers I can confirm the scope and the timeline.",
      "",
      "Thanks!",
    ].join("\n");
  }
  if (lang === "hi") {
    return [
      `Subject: आपका ${typeLabel} शुरू करने से पहले कुछ छोटे सवाल`,
      "",
      "नमस्ते,",
      "",
      "विवरण भेजने के लिए धन्यवाद। आपकी अपेक्षा के अनुसार सही काम बनाने के लिए कृपया इन सवालों के जवाब दें:",
      "",
      lines,
      "",
      "आपके जवाब मिलने के बाद मैं अंतिम स्कोप और समय-सीमा तय कर सकूँगा।",
      "",
      "धन्यवाद!",
    ].join("\n");
  }
  if (lang === "mr") {
    return [
      `Subject: तुमचा ${typeLabel} प्रोजेक्ट सुरू करण्यापूर्वी काही प्रश्न`,
      "",
      "नमस्कार,",
      "",
      "तपशील पाठवल्याबद्दल धन्यवाद. तुमच्या अपेक्षेप्रमाणे काम पूर्ण करण्यासाठी कृपया खालील प्रश्नांची उत्तरे द्या:",
      "",
      lines,
      "",
      "तुमची उत्तरे मिळाल्यावर मी अंतिम स्कोप आणि वेळापत्रक निश्चित करू शकेन.",
      "",
      "धन्यवाद!",
    ].join("\n");
  }
  if (lang === "ta") {
    return [
      `Subject: உங்கள் ${typeLabel} தொடங்குவதற்கு முன் சில கேள்விகள்`,
      "",
      "வணக்கம்,",
      "",
      "விவரங்களை அனுப்பியதற்கு நன்றி. நீங்கள் எதிர்பார்ப்பது போல உருவாக்க கீழே உள்ள கேள்விகளுக்குப் பதிலளிக்க முடியுமா:",
      "",
      lines,
      "",
      "உங்கள் பதில்கள் கிடைத்ததும் இறுதி வரம்பையும் நேரத்தையும் உறுதி செய்ய முடியும்.",
      "",
      "நன்றி!",
    ].join("\n");
  }
  return [
    `Subject: আপনার ${typeLabel} শুরু করার আগে কয়েকটি প্রশ্ন`,
    "",
    "নমস্কার / হ্যালো,",
    "",
    "তথ্য পাঠানোর জন্য ধন্যবাদ। আপনার চাহিদা অনুযায়ী কাজটি ঠিকমতো করার জন্য এই প্রশ্নগুলোর উত্তর দেবেন?",
    "",
    lines,
    "",
    "আপনার উত্তর পেলে আমি চূড়ান্ত স্কোপ ও সময়সীমা জানাতে পারব।",
    "",
    "ধন্যবাদ!",
  ].join("\n");
}

/** Short chat-style version (WhatsApp, Slack, DM). */
export function questionsAsChat(qs: Question[], lang: AppLang = "en"): string {
  const lines = qs.map((q, i) => `${i + 1}) ${q.question}${optionsText(q, lang)}`).join("\n");
  if (lang === "hi") return `नमस्ते! शुरू करने से पहले कुछ छोटे सवाल:\n${lines}\nधन्यवाद, इसके बाद मैं स्कोप और समय तय कर दूँगा।`;
  if (lang === "mr") return `नमस्कार! सुरू करण्यापूर्वी काही छोटे प्रश्न:\n${lines}\nधन्यवाद, यानंतर मी अंतिम स्कोप आणि वेळ कळवेन.`;
  if (lang === "ta") return `வணக்கம்! தொடங்குவதற்கு முன் சில விரைவான கேள்விகள்:\n${lines}\nநன்றி, இதன் பிறகு வரம்பையும் தேதியையும் உறுதி செய்கிறேன்.`;
  if (lang === "bn") return `হ্যালো! কাজ শুরু করার আগে কয়েকটি প্রশ্ন:\n${lines}\nধন্যবাদ, উত্তর পেলে আমি চূড়ান্ত স্কোপ ও সময় জানিয়ে দেব।`;
  return `Hi! Quick questions before I start:\n${lines}\nThanks, then I can confirm scope and timeline.`;
}

/** Markdown file with the brief, checklist and the questions still open. */
export function briefToMarkdown(a: Analysis, fields: BriefField[], checklist: string, qs: Question[], outOfScope?: string, lang: AppLang = "en"): string {
  const typeLabel = TYPE_LABEL_BY_LANG[lang][a.projectType];
  const s = UI_STRINGS[lang];
  const out: string[] = [
    lang === "en" ? "# Project brief (draft)" : `# ${s.draftHeading}`,
    "",
    `**${lang === "en" ? "Project type" : typeLabel}:** ${typeLabel}`,
    "",
    "## Brief",
    "",
  ];
  for (const f of fields) out.push(`- **${f.label}:** ${f.value}`);
  out.push("", `## ${s.checklistHeading}`, "");
  for (const line of checklist.split("\n").filter(Boolean)) out.push(`- ${line.replace(/^\[ \]\s*/, "[ ] ")}`);
  if (outOfScope?.trim()) {
    out.push("", `## ${s.exclusionsHeading}`, "", outOfScope.trim());
  }
  if (qs.length) {
    out.push("", "## Questions for the client", "");
    qs.forEach((q, i) => out.push(`${i + 1}. **${q.priority}:** ${q.question}${optionsText(q, lang)}`));
  }
  out.push("", "_Fields marked unconfirmed were not stated in the request and are not assumed._", "");
  if (lang === "en") {
    out[out.length - 2] = "_Fields marked \"To be confirmed\" were not stated in the request and are not assumed._";
  }
  return out.join("\n");
}

/** Confirmed scope only, ready to paste into a quote. Open items are listed separately and excluded. */
export function scopeSummary(a: Analysis, fields: BriefField[], lang: AppLang = "en"): string {
  const settled = fields.filter((f) => !isUnconfirmedValue(f.value));
  const open = fields.filter((f) => isUnconfirmedValue(f.value));
  const typeLabel = TYPE_LABEL_BY_LANG[lang][a.projectType];
  const head =
    lang === "en"
      ? ["SCOPE SUMMARY (confirmed details only)", `Project type: ${typeLabel}`, ""]
      : [`${sScopeHead(lang)}`, `${typeLabel}`, ""];
  const nothing =
    lang === "en"
      ? "- Nothing is confirmed yet."
      : lang === "hi"
      ? "- अभी कोई बात निश्चित नहीं है।"
      : lang === "mr"
      ? "- अजून काहीही निश्चित नाही."
      : lang === "ta"
      ? "- இன்னும் எதுவும் உறுதி செய்யப்படவில்லை."
      : "- এখনও কিছু চূড়ান্ত হয়নি।";
  const openHead =
    lang === "en"
      ? "Not settled yet (not included in any estimate):"
      : lang === "hi"
      ? "अभी तय नहीं (अनुमान में शामिल नहीं):"
      : lang === "mr"
      ? "अजून ठरलेले नाही (अंदाजात समाविष्ट नाही):"
      : lang === "ta"
      ? "இன்னும் முடிவு செய்யப்படவில்லை (மதிப்பீட்டில் இல்லை):"
      : "এখনও ঠিক হয়নি (কোনো হিসাবে অন্তর্ভুক্ত নয়):";
  const out = [...head];
  out.push(...(settled.length ? settled.map((f) => `- ${f.label}: ${f.value}`) : [nothing]));
  if (open.length) {
    out.push("", openHead);
    out.push(...open.map((f) => `- ${f.label}`));
  }
  return out.join("\n");
}

function sScopeHead(lang: AppLang): string {
  switch (lang) {
    case "hi": return "स्कोप सारांश (केवल निश्चित विवरण)";
    case "mr": return "स्कोप सारांश (फक्त निश्चित तपशील)";
    case "ta": return "திட்ட வரம்பு சுருக்கம் (உறுதி செய்யப்பட்டவை மட்டும்)";
    case "bn": return "স্কোপ সারাংশ (শুধু নিশ্চিত তথ্য)";
    default: return "SCOPE SUMMARY (confirmed details only)";
  }
}
