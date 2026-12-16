import type { ProjectType, Topic } from "./types";

export const SUPPORTED_LANGS = ["en", "hi", "mr", "ta", "bn"] as const;
export type AppLang = (typeof SUPPORTED_LANGS)[number];

export const LANG_LABELS: Record<AppLang, { english: string; native: string }> = {
  en: { english: "English", native: "English" },
  hi: { english: "Hindi", native: "हिन्दी" },
  mr: { english: "Marathi", native: "मराठी" },
  ta: { english: "Tamil", native: "தமிழ்" },
  bn: { english: "Bengali", native: "বাংলা" },
};

export function toAppLang(code?: string | null): AppLang {
  const norm = (code ?? "").toLowerCase().split(/[-_]/)[0];
  if (norm === "hi" || norm === "mr" || norm === "ta" || norm === "bn") return norm;
  return "en";
}

export const TBC_BY_LANG: Record<AppLang, string> = {
  en: "To be confirmed",
  hi: "पुष्टि होनी बाकी है",
  mr: "निश्चित करायचे आहे",
  ta: "உறுதி செய்ய வேண்டும்",
  bn: "নিশ্চিত করা বাকি",
};

export function isUnconfirmedValue(value: string): boolean {
  const v = value.trim();
  if (!v) return true;
  return Object.values(TBC_BY_LANG).includes(v);
}

const UNSURE_SET = new Set([
  "not sure",
  "no idea",
  "unsure",
  "n/a",
  "skip",
  "skipped",
  "-",
  "--",
  ...Object.values(TBC_BY_LANG).map((x) => x.toLowerCase()),
]);

/** True if an answer chip/text settles nothing yet ("Not sure", localized equivalent, or a deferred promise). */
export function isPromiseOrUnsureAnswer(answer: string): boolean {
  const v = answer.trim();
  const lower = v.toLowerCase();
  if (!v || UNSURE_SET.has(lower) || /^-+$/.test(v)) return true;
  if (lower === "पता नहीं" || lower === "निश्चित नाही" || lower === "தெரியவில்லை" || lower === "নিশ্চিত নই") return true;
  if (/\bI will (share|list)\b/i.test(v)) return true;
  // Localized "I will share/tell" chips in hi, mr, ta, bn
  if (/(मैं बताऊंगा|साझा करूंगा|भेजूंगा|मी सांगेन|शेअर करेन|சொல்கிறேன்|அனுப்புகிறேன்|জানাব|শেয়ার করব)/.test(v)) return true;
  return false;
}

export const TYPE_LABEL_BY_LANG: Record<AppLang, Record<ProjectType, string>> = {
  en: {
    website: "Website", ecommerce: "Online store", portfolio: "Portfolio site", app: "App",
    design: "Logo / design", video: "Video", other: "Other project",
  },
  hi: {
    website: "वेबसाइट", ecommerce: "ऑनलाइन स्टोर", portfolio: "पोर्टफोलियो साइट", app: "ऐप",
    design: "लोगो / डिज़ाइन", video: "वीडियो", other: "अन्य प्रोजेक्ट",
  },
  mr: {
    website: "वेबसाइट", ecommerce: "ऑनलाइन स्टोअर", portfolio: "पोर्टफोलिओ साइट", app: "ॲप",
    design: "लोगो / डिझाइन", video: "व्हिडिओ", other: "इतर प्रोजेक्ट",
  },
  ta: {
    website: "இணையதளம்", ecommerce: "ஆன்லைன் கடை", portfolio: "போர்ட்ஃபோலியோ தளம்", app: "செயலி (App)",
    design: "லோகோ / வடிவமைப்பு", video: "வீடியோ", other: "பிற திட்டம்",
  },
  bn: {
    website: "ওয়েবসাইট", ecommerce: "অনলাইন স্টোর", portfolio: "পোর্টফোলিও সাইট", app: "অ্যাপ",
    design: "লোগো / ডিজাইন", video: "ভিডিও", other: "অন্যান্য প্রজেক্ট",
  },
};

export const TOPIC_LABELS_BY_LANG: Record<Exclude<AppLang, "en">, Record<Topic, string>> = {
  hi: {
    pages: "पेज / सेक्शन", features: "फ़ीचर्स / कार्य", content: "टेक्स्ट, फ़ोटो और लोगो",
    design: "लुक और स्टाइल", deadline: "समय-सीमा (Deadline)", budget: "बजट",
    hosting: "होस्टिंग और डोमेन", platform: "प्लेटफ़ॉर्म", revisions: "बदलाव के राउंड",
    done: "काम पूरा मानने की शर्त", audience: "लक्षित दर्शक / उपयोगकर्ता",
    deliverables: "अंतिम फ़ाइलें", products: "प्रोडक्ट्स / कैटलॉग", payments: "भुगतान के तरीके", other: "अन्य विवरण",
  },
  mr: {
    pages: "पाने / विभाग", features: "वैशिष्ट्ये / कार्ये", content: "मजकूर, फोटो आणि लोगो",
    design: "लूक आणि स्टाइल", deadline: "अंतिम तारीख (Deadline)", budget: "बजेट",
    hosting: "होस्टिंग आणि डोमेन", platform: "प्लॅटफॉर्म", revisions: "बदलांचे टप्पे",
    done: "प्रोजेक्ट पूर्ण मानण्याची अट", audience: "मुख्य ग्राहक / वापरकर्ते",
    deliverables: "अंतिम फाइल्स", products: "उत्पादने / कॅटलॉग", payments: "पेमेंटचे पर्याय", other: "इतर तपशील",
  },
  ta: {
    pages: "பக்கங்கள் / பிரிவுகள்", features: "அம்சங்கள் / செயல்பாடுகள்", content: "உரை, புகைப்படங்கள் & லோகோ",
    design: "தோற்றம் மற்றும் பாணி", deadline: "காலக்கெடு", budget: "பட்ஜெட்",
    hosting: "ஹோஸ்டிங் மற்றும் டொமைன்", platform: "தளம் (Platform)", revisions: "திருத்த சுற்றுகள்",
    done: "நிறைவு நிபந்தனை", audience: "முக்கிய பயனர்கள்",
    deliverables: "இறுதி கோப்புகள்", products: "பொருட்கள் / பட்டியல்", payments: "கட்டண முறைகள்", other: "மற்ற விவரங்கள்",
  },
  bn: {
    pages: "পৃষ্ঠা / সেকশন", features: "ফিচার / কাজ", content: "লেখা, ছবি ও লোগো",
    design: "লুক ও ডিজাইন", deadline: "শেষ সময়সীমা (Deadline)", budget: "বাজেট",
    hosting: "হোস্টিং ও ডোমেইন", platform: "প্ল্যাটফর্ম", revisions: "পরিবর্তনের রাউন্ড",
    done: "কাজ শেষ ধরার শর্ত", audience: "লক্ষ্য দর্শক / ব্যবহারকারী",
    deliverables: "চূড়ান্ত ফাইল", products: "পণ্য / ক্যাটালগ", payments: "পেমেন্ট মাধ্যম", other: "অন্যান্য তথ্য",
  },
};

export interface LocalizedQuestionSpec {
  question: string;
  options?: string[];
}

export const TOPIC_QUESTIONS_BY_LANG: Record<Exclude<AppLang, "en">, Record<Topic, LocalizedQuestionSpec>> = {
  hi: {
    pages: { question: "आपको कौन-से पेज या सेक्शन चाहिए (जैसे Home, About, Menu, Contact)?", options: ["1 लैंडिंग पेज", "Home, About, Services, Contact", "5-8 कस्टम पेज", "पता नहीं"] },
    features: { question: "इसमें कौन-से मुख्य फ़ीचर्स होने चाहिए (जैसे ऑनलाइन ऑर्डर, कॉन्टैक्ट फ़ॉर्म, लॉगिन)?", options: ["कॉन्टैक्ट फ़ॉर्म + WhatsApp", "बुकिंग / अपॉइंटमेंट", "लॉगिन + डैशबोर्ड", "पता नहीं"] },
    content: { question: "टेक्स्ट, फ़ोटो और लोगो कौन देगा, और कब तक?", options: ["मैं सब सामग्री दूंगा", "आप लिखें / तैयार करें", "दोनों मिलकर", "पता नहीं"] },
    design: { question: "आपको किस तरह का डिज़ाइन स्टाइल चाहिए?", options: ["मिनिमल और साफ", "बोल्ड और रंगीन", "प्लेफ़ुल", "मैं एक संदर्भ साइट भेजूंगा", "पता नहीं"] },
    deadline: { question: "सटीक अंतिम तारीख क्या है, और क्या यह तय है?", options: ["1 हफ्ते के अंदर", "2 हफ्ते के अंदर", "1 महीने के अंदर", "तय तारीख मैं बताऊंगा", "पता नहीं"] },
    budget: { question: "आपका बजट या अनुमानित रेंज क्या है?", options: ["₹25,000 से कम", "₹25,000 - ₹60,000", "₹60,000 से अधिक", "निश्चित राशि मैं बताऊंगा", "पता नहीं"] },
    hosting: { question: "क्या आपके पास डोमेन और होस्टिंग पहले से है, या सेटअप करना होगा?", options: ["दोनों हैं", "दोनों चाहिए", "केवल डोमेन है", "पता नहीं"] },
    platform: { question: "यह कहाँ चलेगा या पब्लिश होगा (Android, iPhone, वेब)?", options: ["Android", "iPhone", "वेब (Web)", "पता नहीं"] },
    revisions: { question: "कितने राउंड बदलाव (revisions) शामिल रहेंगे?", options: ["1 राउंड", "2 राउंड", "3 राउंड", "पता नहीं"] },
    done: { question: "हम दोनों कैसे तय करेंगे कि प्रोजेक्ट पूरा और स्वीकृत हो गया है?", options: ["अंतिम वर्जन की मेरी मंजूरी पर", "सभी तय फ़ीचर्स चलने पर", "पता नहीं"] },
    audience: { question: "इसके मुख्य उपयोगकर्ता या ग्राहक कौन होंगे?", options: ["स्थानीय ग्राहक", "ऑनलाइन उपभोक्ता (B2C)", "व्यवसाय (B2B)", "पता नहीं"] },
    deliverables: { question: "आपको अंतिम फ़ाइलें किस फ़ॉर्मेट में चाहिए (जैसे PNG, SVG, PDF, MP4)?", options: ["लाइव वेबसाइट", "PNG, SVG और सोर्स फ़ाइलें", "Figma डिज़ाइन + कोड", "पता नहीं"] },
    products: { question: "लगभग कितने प्रोडक्ट्स जुड़ेंगे, और फ़ोटो-विवरण कौन देगा?", options: ["25 तक प्रोडक्ट्स", "25-100 प्रोडक्ट्स", "100+ प्रोडक्ट्स", "पता नहीं"] },
    payments: { question: "ग्राहक किन तरीकों से भुगतान कर सकेंगे?", options: ["UPI", "कार्ड (Cards)", "कैश ऑन डिलीवरी", "पता नहीं"] },
    other: { question: "क्या कोई अन्य जानकारी है जो हमें जाननी चाहिए?" },
  },
  mr: {
    pages: { question: "तुम्हाला कोणती पाने किंवा विभाग हवे आहेत (उदा. Home, About, Menu, Contact)?", options: ["1 लँडिंग पेज", "Home, About, Services, Contact", "5-8 कस्टम पाने", "निश्चित नाही"] },
    features: { question: "त्यात कोणती मुख्य वैशिष्ट्ये हवी आहेत (उदा. ऑनलाइन ऑर्डर, कॉन्टॅक्ट फॉर्म, लॉगिन)?", options: ["कॉन्टॅक्ट फॉर्म + WhatsApp", "बुकिंग / अपॉइंटमेंट", "लॉगिन + डॅशबोर्ड", "निश्चित नाही"] },
    content: { question: "मजकूर, फोटो आणि लोगो कोण देईल, आणि कधीपर्यंत?", options: ["मी सर्व साहित्य देईन", "तुम्ही तयार करा", "दोघे मिळून करू", "निश्चित नाही"] },
    design: { question: "तुम्हाला कोणती डिझाइन स्टाइल हवी आहे?", options: ["मिनिमल आणि स्वच्छ", "बोल्ड आणि रंगीत", "प्लेफुल", "मी एक संदर्भ वेबसाइट शेअर करेन", "निश्चित नाही"] },
    deadline: { question: "नेमकी अंतिम तारीख कोणती आहे, आणि ती निश्चित आहे का?", options: ["1 आठवड्यात", "2 आठवड्यांत", "1 महिन्यात", "निश्चित तारीख मी सांगेन", "निश्चित नाही"] },
    budget: { question: "तुमचे बजेट किंवा अंदाजे रक्कम किती आहे?", options: ["₹25,000 च्या आत", "₹25,000 - ₹60,000", "₹60,000 पेक्षा जास्त", "निश्चित रक्कम मी सांगेन", "निश्चित नाही"] },
    hosting: { question: "तुमच्याकडे डोमेन आणि होस्टिंग आधीपासून आहे का, की सेटअप करावे लागेल?", options: ["दोन्ही आहेत", "दोन्ही हवे आहेत", "फक्त डोमेन आहे", "निश्चित नाही"] },
    platform: { question: "हे कुठे चालेल किंवा प्रकाशित होईल (Android, iPhone, वेब)?", options: ["Android", "iPhone", "वेब (Web)", "निश्चित नाही"] },
    revisions: { question: "बदलांचे (revisions) किती टप्पे समाविष्ट असावेत?", options: ["1 टप्पा", "2 टप्पे", "3 टप्पे", "निश्चित नाही"] },
    done: { question: "प्रोजेक्ट पूर्ण आणि मंजूर झाला हे आपण कसे ठरवू?", options: ["अंतिम आवृत्तीला मी मंजुरी दिल्यावर", "सर्व नमूद फीचर्स नीट चालल्यावर", "निश्चित नाही"] },
    audience: { question: "मुख्य वापरकर्ते किंवा ग्राहक कोण असतील?", options: ["स्थानिक ग्राहक", "ऑनलाइन ग्राहक (B2C)", "व्यवसाय (B2B)", "निश्चित नाही"] },
    deliverables: { question: "तुम्हाला अंतिम फाइल्स कोणत्या स्वरूपात हव्या आहेत (उदा. PNG, SVG, PDF, MP4)?", options: ["लाइव्ह वेबसाइट", "PNG, SVG आणि सोर्स फाइल्स", "Figma डिझाइन + कोड", "निश्चित नाही"] },
    products: { question: "अंदाजे किती उत्पादने असतील, आणि फोटो व माहिती कोण देईल?", options: ["25 पर्यंत उत्पादने", "25-100 उत्पादने", "100+ उत्पादने", "निश्चित नाही"] },
    payments: { question: "ग्राहक कोणत्या माध्यमातून पेमेंट करू शकतील?", options: ["UPI", "कार्ड्स (Cards)", "कॅश ऑन डिलिव्हरी", "निश्चित नाही"] },
    other: { question: "आणखी काही महत्त्वाचे सांगायचे आहे का?" },
  },
  ta: {
    pages: { question: "எந்த பக்கங்கள் அல்லது பிரிவுகள் தேவை (உதா. Home, About, Menu, Contact)?", options: ["1 முகப்புப் பக்கம் (Landing)", "Home, About, Services, Contact", "5-8 பக்கங்கள்", "தெரியவில்லை"] },
    features: { question: "இதில் என்னென்ன வசதிகள் இருக்க வேண்டும் (உதா. ஆன்லைன் ஆர்டர், தொடர்பு படிவம், லாகின்)?", options: ["தொடர்பு படிவம் + WhatsApp", "முன்பதிவு / Booking", "லாகின் + டேஷ்போர்டு", "தெரியவில்லை"] },
    content: { question: "உரை, புகைப்படங்கள் மற்றும் லோகோவை யார் வழங்குவார்கள், எப்போதுக்குள்?", options: ["நானே அனைத்தையும் வழங்குவேன்", "நீங்கள் எழுதித் தாருங்கள்", "இருவரும் இணைந்து", "தெரியவில்லை"] },
    design: { question: "எந்த மாதிரியான வடிவமைப்பு பாணி (Style) வேண்டும்?", options: ["எளிய மற்றும் தெளிவான (Minimal)", "தனித்துவம் & வண்ணமயம்", "பயனர் நட்பு (Playful)", "மாதிரி தளத்தை அனுப்புகிறேன்", "தெரியவில்லை"] },
    deadline: { question: "சரியான இறுதி தேதி என்ன, அது உறுதியானதா?", options: ["1 வாரத்தில்", "2 வாரங்களில்", "1 மாதத்தில்", "சரியான தேதியை சொல்கிறேன்", "தெரியவில்லை"] },
    budget: { question: "உங்கள் பட்ஜெட் அல்லது மதிப்பீட்டு வரம்பு என்ன?", options: ["₹25,000-க்குள்", "₹25,000 - ₹60,000", "₹60,000-க்கு மேல்", "சரியான தொகையை சொல்கிறேன்", "தெரியவில்லை"] },
    hosting: { question: "டொமைன் மற்றும் ஹோஸ்டிங் உங்களிடம் உள்ளதா, அல்லது புதிதாக அமைக்க வேண்டுமா?", options: ["இரண்டும் உள்ளன", "இரண்டும் தேவை", "டொமைன் மட்டும் உள்ளது", "தெரியவில்லை"] },
    platform: { question: "இது எங்கே இயங்கும் அல்லது வெளியிடப்படும் (Android, iPhone, Web)?", options: ["Android", "iPhone", "இணையம் (Web)", "தெரியவில்லை"] },
    revisions: { question: "எத்தனை திருத்த சுற்றுகள் (Revisions) சேர்க்கப்பட வேண்டும்?", options: ["1 சுற்று", "2 சுற்றுகள்", "3 சுற்றுகள்", "தெரியவில்லை"] },
    done: { question: "திட்டம் முழுமையாக முடிந்தது என்பதை நாம் இருவரும் எப்படி உறுதி செய்வது?", options: ["இறுதி பதிப்பை நான் அங்கீகரிக்கும் போது", "குறிப்பிட்ட எல்லா வசதிகளும் இயங்கும் போது", "தெரியவில்லை"] },
    audience: { question: "முக்கிய பயனர்கள் அல்லது வாடிக்கையாளர்கள் யார்?", options: ["உள்ளூர் வாடிக்கையாளர்கள்", "ஆன்லைன் பயனர்கள் (B2C)", "வணிக நிறுவனங்கள் (B2B)", "தெரியவில்லை"] },
    deliverables: { question: "இறுதியாக எந்த கோப்புகள் / வடிவங்கள் வேண்டும் (உதா. PNG, SVG, PDF, MP4)?", options: ["நேரலை இணையதளம் (Live site)", "PNG, SVG & மூலக் கோப்புகள்", "Figma வடிவமைப்பு + குறியீடு", "தெரியவில்லை"] },
    products: { question: "தோராயமாக எத்தனை பொருட்கள் சேர்க்கப்படும், படங்களை யார் தருவார்கள்?", options: ["25 பொருட்கள் வரை", "25-100 பொருட்கள்", "100+ பொருட்கள்", "தெரியவில்லை"] },
    payments: { question: "வாடிக்கையாளர்கள் எந்த முறைகளில் பணம் செலுத்தலாம்?", options: ["UPI", "கார்டுகள் (Cards)", "நேரடி பணம் (COD)", "தெரியவில்லை"] },
    other: { question: "நாங்கள் தெரிந்து கொள்ள வேண்டிய வேறு விவரங்கள் உள்ளனவா?" },
  },
  bn: {
    pages: { question: "আপনার কোন কোন পৃষ্ঠা বা সেকশন দরকার (যেমন Home, About, Menu, Contact)?", options: ["১টি ল্যান্ডিং পেজ", "Home, About, Services, Contact", "৫-৮টি কাস্টম পৃষ্ঠা", "নিশ্চিত নই"] },
    features: { question: "এতে কী কী ফিচার থাকতে হবে (যেমন অনলাইন অর্ডার, কন্টাক্ট ফর্ম, লগইন)?", options: ["কন্টাক্ট ফর্ম + WhatsApp", "বুকিং / অ্যাপয়েন্টমেন্ট", "লগইন + ড্যাশবোর্ড", "নিশ্চিত নই"] },
    content: { question: "লেখা, ছবি ও লোগো কে দেবেন এবং কবে নাগাদ দেবেন?", options: ["আমি সব কনটেন্ট দেব", "আপনারাই তৈরি করবেন", "দুজন মিলে করব", "নিশ্চিত নই"] },
    design: { question: "আপনি কেমন ডিজাইন স্টাইল চান?", options: ["মিনিমাল ও পরিষ্কার", "বোল্ড ও রঙিন", "প্লেফুল", "একটি উদাহরণ সাইট শেয়ার করব", "নিশ্চিত নই"] },
    deadline: { question: "চূড়ান্ত তারিখটি কবে, এবং এটি কি নির্দিষ্ট?", options: ["১ সপ্তাহের মধ্যে", "২ সপ্তাহের মধ্যে", "১ মাসের মধ্যে", "নির্দিষ্ট তারিখ জানাব", "নিশ্চিত নই"] },
    budget: { question: "আপনার বাজেট বা আনুমানিক পরিসীমা কত?", options: ["₹২৫,০০০ এর মধ্যে", "₹২৫,০০০ - ₹৬০,০০০", "₹৬০,০০০ এর বেশি", "নির্দিষ্ট পরিমাণ জানাব", "নিশ্চিত নই"] },
    hosting: { question: "আপনার কি ডোমেইন ও হোস্টিং আছে, নাকি সেটআপ করতে হবে?", options: ["দুটোই আছে", "দুটোই লাগবে", "শুধু ডোমেইন আছে", "নিশ্চিত নই"] },
    platform: { question: "এটি কোথায় চলবে বা প্রকাশিত হবে (Android, iPhone, Web)?", options: ["Android", "iPhone", "ওয়েব (Web)", "নিশ্চিত নই"] },
    revisions: { question: "কয়টি পরিবর্তনের রাউন্ড (revisions) অন্তর্ভুক্ত থাকবে?", options: ["১টি রাউন্ড", "২টি রাউন্ড", "৩টি রাউন্ড", "নিশ্চিত নই"] },
    done: { question: "কাজটি সম্পূর্ণ ও গৃহীত হয়েছে তা আমরা কীভাবে নিশ্চিত করব?", options: ["চূড়ান্ত সংস্করণ অনুমোদনের পর", "উল্লিখিত সব ফিচার কাজ করলে", "নিশ্চিত নই"] },
    audience: { question: "মূল ব্যবহারকারী বা গ্রাহক কারা হবেন?", options: ["স্থানীয় গ্রাহক", "অনলাইন গ্রাহক (B2C)", "ব্যবসায়িক প্রতিষ্ঠান (B2B)", "নিশ্চিত নই"] },
    deliverables: { question: "শেষ পর্যন্ত কোন কোন ফাইল বা ফরম্যাট দরকার (যেমন PNG, SVG, PDF, MP4)?", options: ["লাইভ ওয়েবসাইট", "PNG, SVG ও সোর্স ফাইল", "Figma ডিজাইন + কোড", "নিশ্চিত নই"] },
    products: { question: "আনুমানিক কতগুলো পণ্য থাকবে এবং ছবি ও বিবরণ কে দেবেন?", options: ["২৫টি পর্যন্ত পণ্য", "২৫-১০০টি পণ্য", "১০০+ পণ্য", "নিশ্চিত নই"] },
    payments: { question: "গ্রাহকরা কী কী মাধ্যমে পেমেন্ট করতে পারবেন?", options: ["UPI", "কার্ড (Cards)", "ক্যাশ অন ডেলিভারি", "নিশ্চিত নই"] },
    other: { question: "আমাদের জানার মতো আর কোনো বিষয় আছে কি?" },
  },
};

export function formatUnclearQuestion(topic: Topic, quote: string, lang: AppLang): string {
  if (lang === "en") {
    switch (topic) {
      case "deadline": return `You wrote "${quote}". What exact date do you need it by?`;
      case "budget": return `You wrote "${quote}". What amount or range do you have in mind?`;
      case "pages": return `You wrote "${quote}". Which exact pages or sections do you need?`;
      case "features": return `You wrote "${quote}". Which exact features must be included and which are not needed?`;
      case "revisions": return `You wrote "${quote}". How many rounds of changes should be included?`;
      case "content": return `You wrote "${quote}". Who will provide the text, photos and logo, and by when?`;
      case "hosting": return `You wrote "${quote}". Do you already have a domain and hosting, or should we set them up?`;
      case "payments": return `You wrote "${quote}". Which payment methods should customers be able to use?`;
      case "deliverables": return `You wrote "${quote}". Which final files or formats do you need delivered?`;
      case "products": return `You wrote "${quote}". Roughly how many products need to be added, and who prepares the catalog?`;
      default: return `What do you mean by "${quote}"?`;
    }
  }
  const baseQ = TOPIC_QUESTIONS_BY_LANG[lang][topic].question;
  switch (lang) {
    case "hi": return `आपने "${quote}" लिखा है। ${baseQ}`;
    case "mr": return `तुम्ही "${quote}" असे लिहिले आहे. ${baseQ}`;
    case "ta": return `நீங்கள் "${quote}" என்று குறிப்பிட்டுள்ளீர்கள். ${baseQ}`;
    case "bn": return `আপনি "${quote}" লিখেছেন। ${baseQ}`;
  }
}

export interface UiStrings {
  steps: [string, string, string, string];
  reviewHeading: string;
  originalHeading: string;
  problemsHeading: string;
  unclearTag: string;
  missingTag: string;
  confirmedTag: string;
  alreadyClear: string;
  nothingLeft: string;
  notStated: string;
  editRequestBtn: string;
  nextClarifyBtn: string;
  clarifyHeading: string;
  clarifySubtitle: string;
  useTypedBtn: string;
  copyQuestionsBtn: string;
  askClientHeading: string;
  copyEmailBtn: string;
  copyChatBtn: string;
  createLinkBtn: string;
  backReviewBtn: string;
  nextDraftBtn: string;
  draftHeading: string;
  beforeAfterHeading: string;
  beforeLabel: string;
  afterLabel: string;
  checklistHeading: string;
  exclusionsHeading: string;
  shareHeading: string;
  copyBriefBtn: string;
  copyFinalBtn: string;
  copyChecklistBtn: string;
  copyExclusionsBtn: string;
  copyScopeBtn: string;
  backClarifyBtn: string;
  newRequestBtn: string;
  saveSnapshotBtn: string;
  notSureLabel: string;
  yourAnswerWord: string;
  clientReplyTag: string;
  clarifyHeaderSub: string;
  clarifyProgressDone: string;
  clarifyYourReply: string;
  clarifyCopyReply: string;
  clarifyShareWa: string;
  clarifyShareMail: string;
  couldMean: string;
  answeredTag: string;
  noVagueFound: string;
  nothingMissing: string;
  clearAnswerBtn: string;
  yourAnswerLabel: string;
  typeOwnPlaceholder: string;
  mergeToggleTitle: string;
  mergeReplyBtn: string;
  whatChangedHeading: string;
  replyHighlightHeading: string;
  vagueLabel: string;
  settleOneTap: string;
  closeBtn: string;
}

export const UI_STRINGS: Record<AppLang, UiStrings> = {
  en: {
    steps: ["Paste", "Review", "Clarify", "Draft"],
    reviewHeading: "What needs fixing",
    originalHeading: "Original request",
    problemsHeading: "Problems found",
    unclearTag: "Unclear",
    missingTag: "Missing",
    confirmedTag: "Already clear",
    alreadyClear: "Already clear",
    nothingLeft: "Nothing left to decide. Nice.",
    notStated: "Not stated in the request.",
    editRequestBtn: "Edit request",
    nextClarifyBtn: "Next: clarify",
    clarifyHeading: "Let’s clear it up",
    clarifySubtitle: "Most important first. Tap an answer, or type it in your own words and we’ll tidy it up.",
    useTypedBtn: "Use my typed answers",
    copyQuestionsBtn: "Copy questions",
    askClientHeading: "Don’t know the answers?",
    copyEmailBtn: "Copy as email",
    copyChatBtn: "Copy as chat message",
    createLinkBtn: "Create client link",
    backReviewBtn: "Back to review",
    nextDraftBtn: "Next: see the draft",
    draftHeading: "Your draft brief",
    beforeAfterHeading: "Before and after",
    beforeLabel: "BEFORE: THE CLIENT'S MESSAGE",
    afterLabel: "AFTER: THE CLEAR FINAL MESSAGE",
    checklistHeading: "Deliverables checklist",
    exclusionsHeading: "Not included unless added separately",
    shareHeading: "Share it",
    copyBriefBtn: "Copy brief",
    copyFinalBtn: "Copy final message",
    copyChecklistBtn: "Copy checklist",
    copyExclusionsBtn: "Copy exclusions",
    copyScopeBtn: "Copy scope summary",
    backClarifyBtn: "Back to clarify",
    newRequestBtn: "New request",
    saveSnapshotBtn: "Save snapshot",
    notSureLabel: "Not sure",
    yourAnswerWord: "your answer",
    clientReplyTag: "client reply",
    clarifyHeaderSub: "A few quick questions about your project.",
    clarifyProgressDone: "done",
    clarifyYourReply: "Your reply",
    clarifyCopyReply: "Copy reply",
    clarifyShareWa: "Share via WhatsApp",
    clarifyShareMail: "Share via Email",
    couldMean: "Could mean",
    answeredTag: "Answered",
    noVagueFound: "No vague wording found.",
    nothingMissing: "Nothing missing.",
    clearAnswerBtn: "Clear answer",
    yourAnswerLabel: "Your answer:",
    typeOwnPlaceholder: "Or type the answer in your own words. We will tidy it up.",
    mergeToggleTitle: "I got the client’s reply",
    mergeReplyBtn: "Merge reply into brief",
    whatChangedHeading: "What changed",
    replyHighlightHeading: "Client reply (highlighted)",
    vagueLabel: "Vague",
    settleOneTap: "Settle with one tap:",
    closeBtn: "Close",
  },
  hi: {
    steps: ["पेस्ट करें", "समीक्षा", "स्पष्ट करें", "ड्राफ़्ट"],
    reviewHeading: "क्या ठीक करना है",
    originalHeading: "मूल संदेश",
    problemsHeading: "कमियाँ और स्पष्ट मुद्दे",
    unclearTag: "अस्पष्ट",
    missingTag: "गायब",
    confirmedTag: "स्पष्ट",
    alreadyClear: "पहले से स्पष्ट",
    nothingLeft: "सभी मुख्य बातें तय हो गई हैं।",
    notStated: "संदेश में इसका उल्लेख नहीं है।",
    editRequestBtn: "संदेश बदलें",
    nextClarifyBtn: "आगे: सवाल स्पष्ट करें",
    clarifyHeading: "चलिए इन्हें स्पष्ट करें",
    clarifySubtitle: "सबसे ज़रूरी सवाल पहले। कोई विकल्प चुनें या अपने शब्दों में लिखें।",
    useTypedBtn: "मेरे लिखे उत्तर जोड़ें",
    copyQuestionsBtn: "सवाल कॉपी करें",
    askClientHeading: "क्लाइंट से पूछना है?",
    copyEmailBtn: "ईमेल के रूप में कॉपी",
    copyChatBtn: "चैट संदेश कॉपी",
    createLinkBtn: "क्लाइंट लिंक बनाएँ",
    backReviewBtn: "समीक्षा पर वापस",
    nextDraftBtn: "आगे: ड्राफ़्ट देखें",
    draftHeading: "आपका ड्राफ़्ट ब्रीफ़",
    beforeAfterHeading: "पहले और अब",
    beforeLabel: "पहले: क्लाइंट का मूल संदेश",
    afterLabel: "अब: स्पष्ट अंतिम संदेश",
    checklistHeading: "डिलीवरी चेकलिस्ट",
    exclusionsHeading: "अलग से न जुड़ने तक शामिल नहीं",
    shareHeading: "शेयर करें",
    copyBriefBtn: "ब्रीफ़ कॉपी करें",
    copyFinalBtn: "अंतिम संदेश कॉपी करें",
    copyChecklistBtn: "चेकलिस्ट कॉपी करें",
    copyExclusionsBtn: "बहिष्कार कॉपी करें",
    copyScopeBtn: "स्कोप सारांश कॉपी करें",
    backClarifyBtn: "सवालों पर वापस",
    newRequestBtn: "नया संदेश शुरू करें",
    saveSnapshotBtn: "स्नैपशॉट सेव करें",
    notSureLabel: "पता नहीं",
    yourAnswerWord: "आपका उत्तर",
    clientReplyTag: "क्लाइंट का जवाब",
    clarifyHeaderSub: "आपके प्रोजेक्ट के बारे में कुछ ज़रूरी सवाल।",
    clarifyProgressDone: "पूरा",
    clarifyYourReply: "आपका जवाब",
    clarifyCopyReply: "जवाब कॉपी करें",
    clarifyShareWa: "WhatsApp पर भेजें",
    clarifyShareMail: "ईमेल से भेजें",
    couldMean: "संभावित अर्थ",
    answeredTag: "उत्तर मिला",
    noVagueFound: "कोई अस्पष्ट शब्द नहीं मिला।",
    nothingMissing: "कुछ भी अधूरा नहीं है।",
    clearAnswerBtn: "उत्तर हटाएँ",
    yourAnswerLabel: "आपका उत्तर:",
    typeOwnPlaceholder: "या अपने शब्दों में उत्तर लिखें। हम इसे साफ़ कर देंगे।",
    mergeToggleTitle: "क्लाइंट का जवाब मिल गया",
    mergeReplyBtn: "जवाब को ब्रीफ़ में जोड़ें",
    whatChangedHeading: "क्या बदला",
    replyHighlightHeading: "क्लाइंट का जवाब (हाइलाइट)",
    vagueLabel: "अस्पष्ट",
    settleOneTap: "एक टैप से तय करें:",
    closeBtn: "बंद करें",
  },
  mr: {
    steps: ["पेस्ट करा", "तपासणी", "स्पष्ट करा", "मसुदा"],
    reviewHeading: "काय स्पष्ट करायचे आहे",
    originalHeading: "मूळ विनंती",
    problemsHeading: "आढळलेल्या गोष्टी",
    unclearTag: "अस्पष्ट",
    missingTag: "गहाळ",
    confirmedTag: "स्पष्ट",
    alreadyClear: "आधीच स्पष्ट",
    nothingLeft: "सर्व महत्त्वाच्या बाबी निश्चित झाल्या आहेत.",
    notStated: "संदेशात नमूद केलेले नाही.",
    editRequestBtn: "संदेश बदला",
    nextClarifyBtn: "पुढे: प्रश्न स्पष्ट करा",
    clarifyHeading: "चला हे स्पष्ट करूया",
    clarifySubtitle: "महत्त्वाचे प्रश्न आधी. पर्याय निवडा किंवा तुमच्या शब्दांत लिहा.",
    useTypedBtn: "माझी उत्तरे वापरा",
    copyQuestionsBtn: "प्रश्न कॉपी करा",
    askClientHeading: "क्लायंटला विचारायचे आहे का?",
    copyEmailBtn: "ईमेल म्हणून कॉपी करा",
    copyChatBtn: "चॅट मेसेज कॉपी करा",
    createLinkBtn: "क्लायंट लिंक तयार करा",
    backReviewBtn: "तपासणीकडे परत",
    nextDraftBtn: "पुढे: मसुदा पहा",
    draftHeading: "तुमचा ड्राफ्ट ब्रीफ",
    beforeAfterHeading: "आधी आणि नंतर",
    beforeLabel: "आधी: क्लायंटचा मूळ संदेश",
    afterLabel: "नंतर: स्पष्ट अंतिम संदेश",
    checklistHeading: "कामाची यादी (Checklist)",
    exclusionsHeading: "स्वतंत्रपणे ठरवल्याशिवाय समाविष्ट नाही",
    shareHeading: "शेअर करा",
    copyBriefBtn: "ब्रीफ कॉपी करा",
    copyFinalBtn: "अंतिम संदेश कॉपी करा",
    copyChecklistBtn: "यादी कॉपी करा",
    copyExclusionsBtn: "वगळलेल्या गोष्टी कॉपी करा",
    copyScopeBtn: "स्कोप सारांश कॉपी करा",
    backClarifyBtn: "प्रश्नांकडे परत",
    newRequestBtn: "नवीन विनंती",
    saveSnapshotBtn: "स्नॅपशॉट जतन करा",
    notSureLabel: "निश्चित नाही",
    yourAnswerWord: "तुमचे उत्तर",
    clientReplyTag: "क्लायंटचे उत्तर",
    clarifyHeaderSub: "तुमच्या प्रोजेक्टबद्दल काही छोटे प्रश्न.",
    clarifyProgressDone: "पूर्ण",
    clarifyYourReply: "तुमचे उत्तर",
    clarifyCopyReply: "उत्तर कॉपी करा",
    clarifyShareWa: "WhatsApp वर शेअर करा",
    clarifyShareMail: "ईमेलने शेअर करा",
    couldMean: "संभाव्य अर्थ",
    answeredTag: "उत्तर दिले",
    noVagueFound: "कोणतेही अस्पष्ट शब्द आढळले नाहीत.",
    nothingMissing: "काहीही गहाळ नाही.",
    clearAnswerBtn: "उत्तर काढा",
    yourAnswerLabel: "तुमचे उत्तर:",
    typeOwnPlaceholder: "किंवा तुमच्या शब्दांत उत्तर लिहा. आम्ही ते नीट मांडू.",
    mergeToggleTitle: "क्लायंटचे उत्तर आले आहे",
    mergeReplyBtn: "उत्तर ब्रीफमध्ये जोडा",
    whatChangedHeading: "काय बदलले",
    replyHighlightHeading: "क्लायंटचे उत्तर (हायलाइट)",
    vagueLabel: "अस्पष्ट",
    settleOneTap: "एका टॅपमध्ये निश्चित करा:",
    closeBtn: "बंद करा",
  },
  ta: {
    steps: ["ஒட்டுக", "ஆய்வு", "தெளிவுபடுத்து", "வரைவு"],
    reviewHeading: "சரி செய்ய வேண்டியவை",
    originalHeading: "அசல் கோரிக்கை",
    problemsHeading: "கண்டறியப்பட்டவை",
    unclearTag: "தெளிவற்றது",
    missingTag: "விடுபட்டது",
    confirmedTag: "தெளிவானது",
    alreadyClear: "ஏற்கனவே தெளிவு",
    nothingLeft: "எல்லா முக்கிய முடிவுகளும் உறுதி செய்யப்பட்டுவிட்டன.",
    notStated: "கோரிக்கையில் குறிப்பிடப்படவில்லை.",
    editRequestBtn: "கோரிக்கையைத் திருத்து",
    nextClarifyBtn: "அடுத்து: கேள்விகள்",
    clarifyHeading: "இவற்றைத் தெளிவுபடுத்துவோம்",
    clarifySubtitle: "முக்கியமானவை முதலில். ஒரு பதிலைத் தட்டவும் அல்லது உங்கள் சொந்த வார்த்தைகளில் தட்டச்சு செய்யவும்.",
    useTypedBtn: "தட்டச்சு செய்த பதில்களைச் சேர்",
    copyQuestionsBtn: "கேள்விகளை நகலெடு",
    askClientHeading: "வாடிக்கையாளரிடம் கேட்க வேண்டுமா?",
    copyEmailBtn: "மின்னஞ்சலாக நகலெடு",
    copyChatBtn: "அரட்டை செய்தியாக நகலெடு",
    createLinkBtn: "வாடிக்கையாளர் இணைப்பை உருவாக்கு",
    backReviewBtn: "ஆய்வுக்குத் திரும்பு",
    nextDraftBtn: "அடுத்து: வரைவைப் பார்",
    draftHeading: "உங்கள் திட்ட வரைவு (Brief)",
    beforeAfterHeading: "முன்பும் பின்பும்",
    beforeLabel: "முன்பு: வாடிக்கையாளரின் செய்தி",
    afterLabel: "பின்பு: தெளிவான இறுதிச் செய்தி",
    checklistHeading: "வழங்க வேண்டியவை பட்டியல்",
    exclusionsHeading: "தனியாகச் சேர்க்காவிட்டால் இதில் அடங்காது",
    shareHeading: "பகிரவும்",
    copyBriefBtn: "வரைவை நகலெடு",
    copyFinalBtn: "இறுதிச் செய்தியை நகலெடு",
    copyChecklistBtn: "பட்டியலை நகலெடு",
    copyExclusionsBtn: "விலக்குகளை நகலெடு",
    copyScopeBtn: "சுருக்கத்தை நகலெடு",
    backClarifyBtn: "கேள்விகளுக்குத் திரும்பு",
    newRequestBtn: "புதிய கோரிக்கை",
    saveSnapshotBtn: "ஸ்னாப்ஷாட்டைச் சேமி",
    notSureLabel: "தெரியவில்லை",
    yourAnswerWord: "உங்கள் பதில்",
    clientReplyTag: "வாடிக்கையாளர் பதில்",
    clarifyHeaderSub: "உங்கள் திட்டத்தைப் பற்றிய சில விரைவான கேள்விகள்.",
    clarifyProgressDone: "முடிந்தது",
    clarifyYourReply: "உங்கள் பதில்",
    clarifyCopyReply: "பதிலை நகலெடு",
    clarifyShareWa: "WhatsApp வழியாகப் பகிர்",
    clarifyShareMail: "மின்னஞ்சல் வழியாகப் பகிர்",
    couldMean: "பொருள் இருக்கலாம்",
    answeredTag: "பதிலளிக்கப்பட்டது",
    noVagueFound: "தெளிவற்ற வார்த்தைகள் இல்லை.",
    nothingMissing: "விடுபட்டவை எதுவும் இல்லை.",
    clearAnswerBtn: "பதிலை நீக்கு",
    yourAnswerLabel: "உங்கள் பதில்:",
    typeOwnPlaceholder: "அல்லது உங்கள் சொந்த வார்த்தைகளில் தட்டச்சு செய்யுங்கள். நாங்கள் சுருக்கமாக மாற்றுவோம்.",
    mergeToggleTitle: "வாடிக்கையாளர் பதில் கிடைத்தது",
    mergeReplyBtn: "பதிலை வரைவில் சேர்",
    whatChangedHeading: "மாற்றங்கள்",
    replyHighlightHeading: "வாடிக்கையாளர் பதில் (சிறப்பம்சம்)",
    vagueLabel: "தெளிவற்றது",
    settleOneTap: "ஒரே தட்டில் உறுதி செய்:",
    closeBtn: "மூடு",
  },
  bn: {
    steps: ["পেস্ট করুন", "পর্যালোচনা", "স্পষ্ট করুন", "খসড়া"],
    reviewHeading: "যা ঠিক করা দরকার",
    originalHeading: "মূল বার্তা",
    problemsHeading: "শনাক্তকৃত বিষয়সমূহ",
    unclearTag: "অস্পষ্ট",
    missingTag: "অনুপস্থিত",
    confirmedTag: "স্পষ্ট",
    alreadyClear: "আগেই স্পষ্ট",
    nothingLeft: "সব গুরুত্বপূর্ণ বিষয় নিশ্চিত হয়েছে।",
    notStated: "বার্তায় উল্লেখ করা হয়নি।",
    editRequestBtn: "বার্তা সম্পাদনা",
    nextClarifyBtn: "পরবর্তী: প্রশ্ন স্পষ্ট করুন",
    clarifyHeading: "বিষয়গুলো স্পষ্ট করা যাক",
    clarifySubtitle: "গুরুত্বপূর্ণগুলো আগে। একটি বিকল্প বেছে নিন অথবা নিজের ভাষায় লিখুন।",
    useTypedBtn: "আমার লেখা উত্তর যোগ করুন",
    copyQuestionsBtn: "প্রশ্নগুলো কপি করুন",
    askClientHeading: "ক্লায়েন্টকে জিজ্ঞাসা করবেন?",
    copyEmailBtn: "ইমেইল হিসেবে কপি",
    copyChatBtn: "চ্যাট বার্তা কপি",
    createLinkBtn: "ক্লায়েন্ট লিংক তৈরি করুন",
    backReviewBtn: "পর্যালোচনায় ফিরুন",
    nextDraftBtn: "পরবর্তী: খসড়া দেখুন",
    draftHeading: "আপনার খসড়া ব্রিফ",
    beforeAfterHeading: "আগে এবং পরে",
    beforeLabel: "আগে: ক্লায়েন্টের মূল বার্তা",
    afterLabel: "পরে: স্পষ্ট চূড়ান্ত বার্তা",
    checklistHeading: "ডেলিভারেবলস চেকলিস্ট",
    exclusionsHeading: "আলাদাভাবে যোগ না করলে অন্তর্ভুক্ত নয়",
    shareHeading: "শেয়ার করুন",
    copyBriefBtn: "ব্রিফ কপি করুন",
    copyFinalBtn: "চূড়ান্ত বার্তা কপি করুন",
    copyChecklistBtn: "চেকলিস্ট কপি করুন",
    copyExclusionsBtn: "বাদ থাকা অংশ কপি করুন",
    copyScopeBtn: "স্কোপ সারাংশ কপি",
    backClarifyBtn: "প্রশ্নগুলোতে ফিরুন",
    newRequestBtn: "নতুন অনুরোধ",
    saveSnapshotBtn: "স্ন্যাপশট সেভ করুন",
    notSureLabel: "নিশ্চিত নই",
    yourAnswerWord: "আপনার উত্তর",
    clientReplyTag: "ক্লায়েন্টের উত্তর",
    clarifyHeaderSub: "আপনার প্রজেক্ট সম্পর্কে কয়েকটি সংক্ষিপ্ত প্রশ্ন।",
    clarifyProgressDone: "সম্পন্ন",
    clarifyYourReply: "আপনার উত্তর",
    clarifyCopyReply: "উত্তর কপি করুন",
    clarifyShareWa: "WhatsApp-এ পাঠান",
    clarifyShareMail: "ইমেইলে পাঠান",
    couldMean: "সম্ভাব্য অর্থ",
    answeredTag: "উত্তর দেওয়া হয়েছে",
    noVagueFound: "কোনো অস্পষ্ট শব্দ পাওয়া যায়নি।",
    nothingMissing: "কোনো কিছু বাকি নেই।",
    clearAnswerBtn: "উত্তর মুছুন",
    yourAnswerLabel: "আপনার উত্তর:",
    typeOwnPlaceholder: "অথবা নিজের ভাষায় উত্তর লিখুন। আমরা গুছিয়ে দেব।",
    mergeToggleTitle: "ক্লায়েন্টের উত্তর পেয়েছি",
    mergeReplyBtn: "উত্তরটি ব্রিফে যোগ করুন",
    whatChangedHeading: "যা পরিবর্তন হয়েছে",
    replyHighlightHeading: "ক্লায়েন্টের উত্তর (হাইলাইট)",
    vagueLabel: "অস্পষ্ট",
    settleOneTap: "এক ট্যাপে নিশ্চিত করুন:",
    closeBtn: "বন্ধ করুন",
  },
};
