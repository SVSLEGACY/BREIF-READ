import { isUserAnswerNote, type BriefField } from "./brief";
import { isUnconfirmedValue, TYPE_LABEL_BY_LANG, UI_STRINGS, type AppLang } from "./i18n";
import type { Analysis } from "./types";

export type FinalTone = "standard" | "whatsapp" | "email";

function settledLines(fields: BriefField[], lang: AppLang): string[] {
  const tag = UI_STRINGS[lang].yourAnswerWord;
  return fields
    .filter((f) => !isUnconfirmedValue(f.value))
    .map((f) => `${f.label}: ${f.value}${isUserAnswerNote(f.note) ? ` (${tag})` : ""}`);
}

function openFields(fields: BriefField[]): BriefField[] {
  return fields.filter((f) => isUnconfirmedValue(f.value));
}

interface ToneStrings {
  nothingYet: string;
  waScope: string;
  waConfirmed: string;
  waStill: string;
  waReply: string;
  waDone: string;
  emSubject: (t: string) => string;
  emHi: string;
  emIntro: (t: string) => string;
  emConfirmed: string;
  emStill: string;
  emReply: string;
  emDone: string;
  emRegards: string;
  stIntro: (t: string) => string;
  stStill: string;
  stReply: string;
  stDone: string;
}

const TONE_COPY: Record<AppLang, ToneStrings> = {
  en: {
    nothingYet: "Nothing is confirmed yet.",
    waScope: "Scope Summary",
    waConfirmed: "Confirmed:",
    waStill: "Still needed from you:",
    waReply: "Reply with these details and we can lock this in!",
    waDone: "Everything looks set — let me know if you want any changes before we start!",
    emSubject: (t) => `Subject: Project Scope Confirmation — ${t}`,
    emHi: "Hi,",
    emIntro: (t) => `Thank you for sharing your requirements. Here is a summary of what is confirmed for your ${t} project:`,
    emConfirmed: "Confirmed details:",
    emStill: "Still to confirm (excluded from scope until agreed):",
    emReply: "Could you please share these remaining details so I can confirm the final quote and timeline?",
    emDone: "Everything is confirmed. Please let me know if anything needs adjustment before we begin.",
    emRegards: "Best regards,",
    stIntro: (t) => `Here is what we have for your ${t} project:`,
    stStill: "Still to confirm:",
    stReply: "Could you reply with these details so we can start?",
    stDone: "Everything is confirmed. Please tell me if anything is wrong.",
  },
  hi: {
    nothingYet: "अभी कोई बात निश्चित नहीं हुई है।",
    waScope: "प्रोजेक्ट स्कोप सारांश",
    waConfirmed: "निश्चित विवरण:",
    waStill: "आपसे अभी ये जानकारी चाहिए:",
    waReply: "कृपया ये विवरण भेजें ताकि हम काम पक्का कर सकें!",
    waDone: "सब कुछ तय हो गया है — शुरू करने से पहले कोई बदलाव हो तो बताएं!",
    emSubject: (t) => `Subject: प्रोजेक्ट स्कोप पुष्टि — ${t}`,
    emHi: "नमस्ते,",
    emIntro: (t) => `अपनी आवश्यकताएँ साझा करने के लिए धन्यवाद। आपके ${t} प्रोजेक्ट की पक्की जानकारी इस प्रकार है:`,
    emConfirmed: "निश्चित विवरण:",
    emStill: "अभी पुष्टि बाकी (सहमति तक शामिल नहीं):",
    emReply: "कृपया ये बचे हुए विवरण साझा करें ताकि मैं अंतिम बजट और समय-सीमा तय कर सकूँ।",
    emDone: "सभी बातें तय हो गई हैं। शुरू करने से पहले कोई बदलाव हो तो बताएं।",
    emRegards: "धन्यवाद,",
    stIntro: (t) => `आपके ${t} प्रोजेक्ट का सारांश इस प्रकार है:`,
    stStill: "अभी पुष्टि बाकी:",
    stReply: "शुरू करने के लिए कृपया इन बातों का जवाब दें:",
    stDone: "सब कुछ निश्चित है। कुछ बदलना हो तो बताएं।",
  },
  mr: {
    nothingYet: "अजून काहीही निश्चित झालेले नाही.",
    waScope: "प्रोजेक्ट स्कोप सारांश",
    waConfirmed: "निश्चित झालेले तपशील:",
    waStill: "तुमच्याकडून अजून ही माहिती हवी आहे:",
    waReply: "कृपया हे तपशील पाठवा म्हणजे आपण काम निश्चित करू शकू!",
    waDone: "सर्व काही ठरले आहे — सुरू करण्यापूर्वी काही बदल असल्यास सांगा!",
    emSubject: (t) => `Subject: प्रोजेक्ट स्कोप निश्चिती — ${t}`,
    emHi: "नमस्कार,",
    emIntro: (t) => `तुमच्या गरजा शेअर केल्याबद्दल धन्यवाद. तुमच्या ${t} प्रोजेक्टसाठी निश्चित झालेला सारांश खालीलप्रमाणे:`,
    emConfirmed: "निश्चित तपशील:",
    emStill: "निश्चित करणे बाकी (संमतीपर्यंत कामात समाविष्ट नाही):",
    emReply: "अंतिम कोट आणि वेळ निश्चित करण्यासाठी कृपया हे उर्वरित तपशील शेअर करा.",
    emDone: "सर्व काही निश्चित आहे. सुरू करण्यापूर्वी काही बदल असल्यास कळवा.",
    emRegards: "धन्यवाद,",
    stIntro: (t) => `तुमच्या ${t} प्रोजेक्टसाठी आतापर्यंत निश्चित माहिती:`,
    stStill: "निश्चित करायचे राहिलेले:",
    stReply: "आपण काम सुरू करू शकू म्हणून कृपया याचे उत्तर द्या:",
    stDone: "सर्व काही पक्के आहे. काही चूक वाटल्यास नक्की सांगा.",
  },
  ta: {
    nothingYet: "இன்னும் எதுவும் உறுதி செய்யப்படவில்லை.",
    waScope: "திட்ட வரம்பு சுருக்கம்",
    waConfirmed: "உறுதி செய்யப்பட்டவை:",
    waStill: "உங்களிடம் இருந்து தேவைப்படுபவை:",
    waReply: "இந்த விவரங்களை அனுப்பினால் திட்டத்தை உறுதி செய்யலாம்!",
    waDone: "எல்லாம் தயார் — தொடங்குவதற்கு முன் ஏதேனும் மாற்றம் இருந்தால் சொல்லுங்கள்!",
    emSubject: (t) => `Subject: திட்ட வரம்பு உறுதிப்படுத்தல் — ${t}`,
    emHi: "வணக்கம்,",
    emIntro: (t) => `உங்கள் தேவைகளைப் பகிர்ந்ததற்கு நன்றி. உங்கள் ${t} திட்டத்திற்கு உறுதி செய்யப்பட்ட விவரங்கள்:`,
    emConfirmed: "உறுதி செய்யப்பட்ட விவரங்கள்:",
    emStill: "இன்னும் உறுதி செய்ய வேண்டியவை (ஒப்புக்கொள்ளும் வரை உள்ளடக்கப்படாது):",
    emReply: "இறுதி கட்டணம் மற்றும் கால அளவை உறுதி செய்ய மீதமுள்ள விவரங்களைப் பகிர முடியுமா?",
    emDone: "எல்லாம் உறுதி செய்யப்பட்டுவிட்டது. தொடங்குவதற்கு முன் மாற்றம் தேவைப்பட்டால் தெரிவிக்கவும்.",
    emRegards: "நன்றி,",
    stIntro: (t) => `உங்கள் ${t} திட்டத்திற்கான தற்போதைய விவரங்கள்:`,
    stStill: "இன்னும் உறுதி செய்ய வேண்டியவை:",
    stReply: "நாம் தொடங்குவதற்கு இந்த விவரங்களுக்கு பதிலளிக்க முடியுமா?",
    stDone: "எல்லாம் உறுதி செய்யப்பட்டுவிட்டது. மாற்றம் இருந்தால் தெரிவிக்கவும்.",
  },
  bn: {
    nothingYet: "এখনও কোনো কিছু চূড়ান্ত হয়নি।",
    waScope: "প্রজেক্ট স্কোপ সারাংশ",
    waConfirmed: "নিশ্চিত তথ্য:",
    waStill: "আপনার কাছ থেকে আরও যা জানা দরকার:",
    waReply: "এই তথ্যগুলো দিলে আমরা চূড়ান্ত কাজ শুরু করতে পারব!",
    waDone: "সবকিছু ঠিক আছে — শুরু করার আগে কোনো পরিবর্তন চাইলে জানাবেন!",
    emSubject: (t) => `Subject: প্রজেক্ট স্কোপ নিশ্চিতকরণ — ${t}`,
    emHi: "নমস্কার / হ্যালো,",
    emIntro: (t) => `আপনার চাহিদা জানানোর জন্য ধন্যবাদ। আপনার ${t} প্রজেক্টের জন্য যা নিশ্চিত হয়েছে তার সারাংশ:`,
    emConfirmed: "নিশ্চিত বিবরণ:",
    emStill: "এখনও নিশ্চিত করা বাকি (চুক্তি না হওয়া পর্যন্ত অন্তর্ভুক্ত নয়):",
    emReply: "চূড়ান্ত খরচ ও সময়সীমা জানাতে দয়া করে এই বাকি তথ্যগুলো দিন।",
    emDone: "সবকিছু চূড়ান্ত হয়েছে। শুরু করার আগে কোনো পরিবর্তন লাগলে জানাবেন।",
    emRegards: "ধন্যবাদান্তে,",
    stIntro: (t) => `আপনার ${t} প্রজেক্টের জন্য আমাদের বর্তমান সারাংশ:`,
    stStill: "নিশ্চিত করা বাকি:",
    stReply: "শুরু করার জন্য অনুগ্রহ করে এই বিষয়গুলো জানাবেন?",
    stDone: "সবকিছু নিশ্চিত হয়েছে। কোনো ভুল থাকলে জানাবেন।",
  },
};

/**
 * The "after" message: a clear summary built only from the brief fields (confirmed quotes
 * and answers the user gave), formatted in the selected tone and language.
 */
export function finalMessage(a: Analysis, fields: BriefField[], tone?: FinalTone, lang: AppLang = "en"): string {
  const settled = settledLines(fields, lang);
  const open = openFields(fields);
  const typeLabel = TYPE_LABEL_BY_LANG[lang][a.projectType];
  const typeLower = lang === "en" ? typeLabel.toLowerCase() : typeLabel;
  const c = TONE_COPY[lang];

  if (tone === "whatsapp") {
    const out = [`*${typeLabel} ${c.waScope}*`, "", `*${c.waConfirmed}*`];
    out.push(...(settled.length ? settled.map((l) => `• ${l}`) : [`• ${c.nothingYet}`]));
    if (open.length) {
      out.push("", `*${c.waStill}*`, ...open.map((f) => `• ${f.label}`), "", c.waReply);
    } else {
      out.push("", c.waDone);
    }
    return out.join("\n");
  }

  if (tone === "email") {
    const out = [c.emSubject(typeLabel), "", c.emHi, "", c.emIntro(typeLower), "", c.emConfirmed];
    out.push(...(settled.length ? settled.map((l) => `- ${l}`) : [`- ${c.nothingYet}`]));
    if (open.length) {
      out.push("", c.emStill, ...open.map((f) => `- ${f.label}`), "", c.emReply);
    } else {
      out.push("", c.emDone);
    }
    out.push("", c.emRegards);
    return out.join("\n");
  }

  const out = [c.stIntro(typeLower), ""];
  out.push(...(settled.length ? settled.map((l) => `- ${l}`) : [`- ${c.nothingYet}`]));
  if (open.length) {
    out.push("", c.stStill, ...open.map((f) => `- ${f.label}`), "", c.stReply);
  } else {
    out.push("", c.stDone);
  }
  return out.join("\n");
}
